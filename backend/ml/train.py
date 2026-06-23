import os
import time
import json
import numpy as np
import matplotlib.pyplot as plt
from sklearn.metrics import classification_report, confusion_matrix, precision_recall_fscore_support, roc_curve, auc
import torch
import torch.nn as nn
import torch.optim as optim
from torch.optim.lr_scheduler import ReduceLROnPlateau
from torch.utils.data import DataLoader, Subset, TensorDataset
from torchvision import transforms, datasets, models
from torch.utils.tensorboard import SummaryWriter

# Configuration constants
CLASSES = [
    "Plastic", "Paper", "Cardboard", "Glass", "Metal", 
    "Organic Waste", "Food Waste", "Battery", "Electronic Waste", 
    "Medical Waste", "Hazardous Waste", "Textile", "Mixed Waste"
]
NUM_CLASSES = len(CLASSES)
IMG_SIZE = 224
BATCH_SIZE = 32
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# 1. Data Augmentation and Preprocessing Pipelines
train_transform = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomRotation(15),
    transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.2),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
])

val_transform = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
])

# Dummy Dataset Generator for running tests in headless/dataset-less environments
def get_dummy_data(num_samples=130):
    print("Dataset not found. Generating dummy dataset for testing pipeline...")
    dummy_imgs = torch.randn(num_samples, 3, IMG_SIZE, IMG_SIZE)
    dummy_labels = torch.randint(0, NUM_CLASSES, (num_samples,))
    dataset = TensorDataset(dummy_imgs, dummy_labels)
    return dataset

# 2. Dynamic Model Loader for comparison
def get_model(model_name: str, num_classes: int):
    print(f"Initializing {model_name} with Transfer Learning...")
    if model_name == "MobileNetV3":
        model = models.mobilenet_v3_large(weights=models.MobileNetV3_Large_Weights.DEFAULT)
        in_features = model.classifier[3].in_features
        model.classifier[3] = nn.Linear(in_features, num_classes)
    elif model_name == "EfficientNetV2":
        model = models.efficientnet_v2_s(weights=models.EfficientNet_V2_S_Weights.DEFAULT)
        in_features = model.classifier[1].in_features
        model.classifier[1] = nn.Linear(in_features, num_classes)
    elif model_name == "ConvNeXt Tiny":
        model = models.convnext_tiny(weights=models.ConvNeXt_Tiny_Weights.DEFAULT)
        in_features = model.classifier[2].in_features
        model.classifier[2] = nn.Linear(in_features, num_classes)
    elif model_name == "ResNet50":
        model = models.resnet50(weights=models.ResNet50_Weights.DEFAULT)
        in_features = model.fc.in_features
        model.fc = nn.Linear(in_features, num_classes)
    elif model_name == "Vision Transformer":
        model = models.vit_b_16(weights=models.ViT_B_16_Weights.DEFAULT)
        in_features = model.heads.head.in_features
        model.heads.head = nn.Linear(in_features, num_classes)
    elif model_name == "Swin Transformer":
        model = models.swin_t(weights=models.Swin_T_Weights.DEFAULT)
        in_features = model.head.in_features
        model.head = nn.Linear(in_features, num_classes)
    else:
        raise ValueError(f"Unknown model name: {model_name}")
    
    return model.to(DEVICE)

# 3. Training Loop with Mixed Precision and Early Stopping
def train_one_epoch(model, loader, criterion, optimizer, scaler):
    model.train()
    running_loss = 0.0
    correct = 0
    total = 0
    
    for images, labels in loader:
        images, labels = images.to(DEVICE), labels.to(DEVICE)
        optimizer.zero_grad()
        
        # Mixed Precision Training
        with torch.cuda.amp.autocast(enabled=(DEVICE.type == "cuda")):
            outputs = model(images)
            loss = criterion(outputs, labels)
            
        if DEVICE.type == "cuda":
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
        else:
            loss.backward()
            optimizer.step()
            
        running_loss += loss.item() * images.size(0)
        _, predicted = outputs.max(1)
        total += labels.size(0)
        correct += predicted.eq(labels).sum().item()
        
    epoch_loss = running_loss / total
    epoch_acc = correct / total
    return epoch_loss, epoch_acc

def validate(model, loader, criterion):
    model.eval()
    running_loss = 0.0
    correct = 0
    total = 0
    all_preds = []
    all_targets = []
    all_probs = []
    
    with torch.no_grad():
        for images, labels in loader:
            images, labels = images.to(DEVICE), labels.to(DEVICE)
            outputs = model(images)
            loss = criterion(outputs, labels)
            
            running_loss += loss.item() * images.size(0)
            probs = torch.softmax(outputs, dim=1)
            _, predicted = outputs.max(1)
            
            total += labels.size(0)
            correct += predicted.eq(labels).sum().item()
            
            all_preds.extend(predicted.cpu().numpy())
            all_targets.extend(labels.cpu().numpy())
            all_probs.extend(probs.cpu().numpy())
            
    val_loss = running_loss / total
    val_acc = correct / total
    return val_loss, val_acc, np.array(all_preds), np.array(all_targets), np.array(all_probs)

# 4. Generate & Save Performance Visualizations
def generate_plots(history, model_name, output_dir="backend/ml/runs"):
    os.makedirs(output_dir, exist_ok=True)
    
    # Loss curves
    plt.figure(figsize=(10, 5))
    plt.plot(history['train_loss'], label='Train Loss')
    plt.plot(history['val_loss'], label='Val Loss')
    plt.title(f'{model_name} Training & Validation Loss')
    plt.xlabel('Epochs')
    plt.ylabel('Loss')
    plt.legend()
    plt.savefig(f"{output_dir}/{model_name}_loss.png")
    plt.close()
    
    # Accuracy curves
    plt.figure(figsize=(10, 5))
    plt.plot(history['train_acc'], label='Train Accuracy')
    plt.plot(history['val_acc'], label='Val Accuracy')
    plt.title(f'{model_name} Training & Validation Accuracy')
    plt.xlabel('Epochs')
    plt.ylabel('Accuracy')
    plt.legend()
    plt.savefig(f"{output_dir}/{model_name}_accuracy.png")
    plt.close()

# 5. Core Runner function
def run_model_comparison(data_dir=None, epochs=3, run_cv=False):
    os.makedirs("backend/ml/runs", exist_ok=True)
    
    # Load dataset or generate mock
    if data_dir and os.path.exists(data_dir):
        full_dataset = datasets.ImageFolder(data_dir, transform=train_transform)
        val_dataset = datasets.ImageFolder(data_dir, transform=val_transform)
    else:
        full_dataset = get_dummy_data()
        val_dataset = full_dataset # Simpler for dummy tests
        
    num_samples = len(full_dataset)
    indices = np.arange(num_samples)
    np.random.shuffle(indices)
    
    # Train / Val Split (80 / 20)
    split = int(num_samples * 0.8)
    train_idx, val_idx = indices[:split], indices[split:]
    
    # Subsets
    if isinstance(full_dataset, datasets.ImageFolder):
        train_sub = Subset(full_dataset, train_idx)
        val_sub = Subset(val_dataset, val_idx)
    else:
        train_sub = Subset(full_dataset, train_idx)
        val_sub = Subset(val_dataset, val_idx)
        
    train_loader = DataLoader(train_sub, batch_size=BATCH_SIZE, shuffle=True)
    val_loader = DataLoader(val_sub, batch_size=BATCH_SIZE, shuffle=False)
    
    models_to_compare = [
        "MobileNetV3", "EfficientNetV2", "ResNet50", 
        "ConvNeXt Tiny", "Vision Transformer", "Swin Transformer"
    ]
    
    comparison_results = {}
    best_overall_accuracy = 0.0
    best_model_name = ""
    
    for name in models_to_compare:
        print(f"\n========================================\nTraining {name}\n========================================")
        model = get_model(name, NUM_CLASSES)
        criterion = nn.CrossEntropyLoss()
        optimizer = optim.AdamW(model.parameters(), lr=1e-4, weight_decay=1e-2)
        scheduler = ReduceLROnPlateau(optimizer, mode='min', factor=0.5, patience=2)
        scaler = torch.cuda.amp.GradScaler(enabled=(DEVICE.type == "cuda"))
        writer = SummaryWriter(log_dir=f"backend/ml/runs/tensorboard/{name}")
        
        history = {'train_loss': [], 'train_acc': [], 'val_loss': [], 'val_acc': []}
        
        # Early Stopping Config
        best_val_loss = float('inf')
        patience_counter = 0
        patience_limit = 5
        
        for epoch in range(epochs):
            t_loss, t_acc = train_one_epoch(model, train_loader, criterion, optimizer, scaler)
            v_loss, v_acc, preds, targets, probs = validate(model, val_loader, criterion)
            
            scheduler.step(v_loss)
            
            history['train_loss'].append(t_loss)
            history['train_acc'].append(t_acc)
            history['val_loss'].append(v_loss)
            history['val_acc'].append(v_acc)
            
            # TensorBoard logging
            writer.add_scalar('Loss/train', t_loss, epoch)
            writer.add_scalar('Loss/val', v_loss, epoch)
            writer.add_scalar('Accuracy/train', t_acc, epoch)
            writer.add_scalar('Accuracy/val', v_acc, epoch)
            
            print(f"Epoch {epoch+1}/{epochs} | Train Loss: {t_loss:.4f} Acc: {t_acc:.4f} | Val Loss: {v_loss:.4f} Acc: {v_acc:.4f}")
            
            # Early stopping and checkpoint check
            if v_loss < best_val_loss:
                best_val_loss = v_loss
                patience_counter = 0
                torch.save(model.state_dict(), f"backend/ml/runs/{name}_checkpoint.pth")
            else:
                patience_counter += 1
                if patience_counter >= patience_limit:
                    print("Early stopping triggered.")
                    break
        
        # Load best weights for validation reporting
        if os.path.exists(f"backend/ml/runs/{name}_checkpoint.pth"):
            model.load_state_dict(torch.load(f"backend/ml/runs/{name}_checkpoint.pth"))
            
        val_loss, val_acc, preds, targets, probs = validate(model, val_loader, criterion)
        generate_plots(history, name)
        
        # Calculate Classification Metrics
        precision, recall, f1, _ = precision_recall_fscore_support(targets, preds, average='weighted', zero_division=0)
        
        comparison_results[name] = {
            "val_loss": val_loss,
            "accuracy": val_acc,
            "precision": precision,
            "recall": recall,
            "f1_score": f1
        }
        
        # Select overall best model based on F1 / Accuracy
        if val_acc > best_overall_accuracy:
            best_overall_accuracy = val_acc
            best_model_name = name
            torch.save(model.state_dict(), "backend/ml/runs/best_model.pth")
            
        writer.close()
        
    # Write summary files
    summary_path = "backend/ml/runs/comparison_summary.json"
    with open(summary_path, "w") as f:
        json.dump(comparison_results, f, indent=4)
        
    print(f"\nTraining Complete. Best Model: {best_model_name} with Val Accuracy: {best_overall_accuracy:.4f}")
    
if __name__ == "__main__":
    run_model_comparison(epochs=2)
