import argparse
import json
import os
import random
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader, Subset
from torchvision import datasets, models, transforms

IMG_SIZE = 224
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
RUNS_DIR = Path("backend/ml/runs")


def set_seed(seed: int):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def build_model(num_classes: int, pretrained: bool):
    weights = models.MobileNet_V3_Large_Weights.DEFAULT if pretrained else None
    model = models.mobilenet_v3_large(weights=weights)
    in_features = model.classifier[3].in_features
    model.classifier[3] = nn.Linear(in_features, num_classes)
    return model.to(DEVICE)


def make_loaders(data_dir: Path, batch_size: int, seed: int):
    if not data_dir.exists():
        raise FileNotFoundError(f"Dataset directory not found: {data_dir}")

    class_dirs = sorted(p for p in data_dir.iterdir() if p.is_dir())
    if len(class_dirs) < 2:
        raise ValueError(f"Expected class folders under {data_dir}, found {len(class_dirs)}")

    train_transform = transforms.Compose(
        [
            transforms.Resize((IMG_SIZE, IMG_SIZE)),
            transforms.RandomHorizontalFlip(),
            transforms.RandomRotation(12),
            transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.15),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ]
    )
    val_transform = transforms.Compose(
        [
            transforms.Resize((IMG_SIZE, IMG_SIZE)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ]
    )

    train_dataset = datasets.ImageFolder(str(data_dir), transform=train_transform)
    val_dataset = datasets.ImageFolder(str(data_dir), transform=val_transform)

    indices = np.arange(len(train_dataset))
    rng = np.random.default_rng(seed)
    rng.shuffle(indices)
    split = int(len(indices) * 0.8)
    train_idx, val_idx = indices[:split], indices[split:]

    return (
        DataLoader(Subset(train_dataset, train_idx), batch_size=batch_size, shuffle=True, num_workers=0),
        DataLoader(Subset(val_dataset, val_idx), batch_size=batch_size, shuffle=False, num_workers=0),
        train_dataset.classes,
    )


def run_epoch(model, loader, criterion, optimizer=None):
    training = optimizer is not None
    model.train(training)
    total_loss = 0.0
    correct = 0
    total = 0
    all_preds = []
    all_targets = []

    for images, labels in loader:
        images, labels = images.to(DEVICE), labels.to(DEVICE)

        if training:
            optimizer.zero_grad()

        with torch.set_grad_enabled(training):
            outputs = model(images)
            loss = criterion(outputs, labels)
            if training:
                loss.backward()
                optimizer.step()

        preds = outputs.argmax(dim=1)
        total_loss += loss.item() * labels.size(0)
        correct += (preds == labels).sum().item()
        total += labels.size(0)
        all_preds.extend(preds.cpu().numpy())
        all_targets.extend(labels.cpu().numpy())

    class_ids = sorted(set(all_targets))
    weighted_f1 = 0.0
    weighted_precision = 0.0
    weighted_recall = 0.0
    for class_id in class_ids:
        tp = sum(1 for pred, target in zip(all_preds, all_targets) if pred == class_id and target == class_id)
        fp = sum(1 for pred, target in zip(all_preds, all_targets) if pred == class_id and target != class_id)
        fn = sum(1 for pred, target in zip(all_preds, all_targets) if pred != class_id and target == class_id)
        support = sum(1 for target in all_targets if target == class_id)
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = (2 * precision * recall / (precision + recall)) if precision + recall else 0.0
        weight = support / total
        weighted_precision += precision * weight
        weighted_recall += recall * weight
        weighted_f1 += f1 * weight

    return {
        "loss": total_loss / total,
        "accuracy": correct / total,
        "precision": float(weighted_precision),
        "recall": float(weighted_recall),
        "f1_score": float(weighted_f1),
    }


def train(data_dir: Path, epochs: int, batch_size: int, lr: float, pretrained: bool, seed: int):
    set_seed(seed)
    RUNS_DIR.mkdir(parents=True, exist_ok=True)

    train_loader, val_loader, class_names = make_loaders(data_dir, batch_size, seed)
    model = build_model(len(class_names), pretrained)
    criterion = nn.CrossEntropyLoss()
    optimizer = optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)

    best_f1 = -1.0
    history = []
    for epoch in range(1, epochs + 1):
        train_metrics = run_epoch(model, train_loader, criterion, optimizer)
        val_metrics = run_epoch(model, val_loader, criterion)
        row = {"epoch": epoch, "train": train_metrics, "validation": val_metrics}
        history.append(row)
        print(
            f"Epoch {epoch}/{epochs} | "
            f"train acc {train_metrics['accuracy']:.3f} | "
            f"val acc {val_metrics['accuracy']:.3f} | "
            f"val f1 {val_metrics['f1_score']:.3f}"
        )

        if val_metrics["f1_score"] > best_f1:
            best_f1 = val_metrics["f1_score"]
            torch.save(
                {
                    "model_state_dict": model.state_dict(),
                    "class_names": class_names,
                    "model": "mobilenet_v3_large",
                    "image_size": IMG_SIZE,
                    "validation": val_metrics,
                },
                RUNS_DIR / "best_model.pth",
            )

    (RUNS_DIR / "class_names.txt").write_text("\n".join(class_names) + "\n")
    (RUNS_DIR / "training_summary.json").write_text(
        json.dumps(
            {
                "dataset": str(data_dir),
                "class_names": class_names,
                "device": str(DEVICE),
                "epochs": epochs,
                "batch_size": batch_size,
                "pretrained": pretrained,
                "history": history,
            },
            indent=2,
        )
    )
    print(f"Saved real TrashNet model to {RUNS_DIR / 'best_model.pth'}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train EcoWatch TrashNet classifier.")
    parser.add_argument("--data-dir", default="dataset-resized", help="Folder containing TrashNet class subfolders.")
    parser.add_argument("--epochs", type=int, default=5)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--pretrained", action="store_true", help="Use ImageNet weights if available/downloadable.")
    args = parser.parse_args()

    train(Path(args.data_dir), args.epochs, args.batch_size, args.lr, args.pretrained, args.seed)
