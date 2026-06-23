import os
from pathlib import Path

import torch
import torch.nn as nn
from PIL import Image
from torchvision import models, transforms

RUNS_DIR = Path("backend/ml/runs")
WEIGHTS_PATH = RUNS_DIR / "best_model.pth"
CLASS_NAMES_PATH = RUNS_DIR / "class_names.txt"
DATASET_DIR = Path("dataset-resized")

TRASHNET_CLASSES = ["cardboard", "glass", "metal", "paper", "plastic", "trash"]

WASTE_METADATA = {
    "cardboard": {
        "waste_name": "Cardboard",
        "category": "Recyclable",
        "material_type": "Corrugated/card stock fiber",
        "recyclability": True,
        "carbon_impact": 1.0,
        "disposal_method": "Flatten, keep dry, and place in the paper/cardboard recycling stream.",
        "nearby_recycling_method": "Baled and repulped into packaging board.",
        "estimated_value": 0.07,
    },
    "glass": {
        "waste_name": "Glass",
        "category": "Recyclable",
        "material_type": "Soda-lime container glass",
        "recyclability": True,
        "carbon_impact": 0.3,
        "disposal_method": "Rinse and place in the glass recycling bin; do not mix with ceramics.",
        "nearby_recycling_method": "Crushed into cullet and remelted for new bottles or jars.",
        "estimated_value": 0.03,
    },
    "metal": {
        "waste_name": "Metal",
        "category": "Recyclable",
        "material_type": "Aluminum or steel packaging",
        "recyclability": True,
        "carbon_impact": 2.1,
        "disposal_method": "Rinse cans and place in the metal recycling stream.",
        "nearby_recycling_method": "Sorted magnetically/eddy-current separated and smelted.",
        "estimated_value": 0.25,
    },
    "paper": {
        "waste_name": "Paper",
        "category": "Recyclable",
        "material_type": "Cellulose fiber",
        "recyclability": True,
        "carbon_impact": 0.8,
        "disposal_method": "Keep clean and dry, then place in the paper recycling bin.",
        "nearby_recycling_method": "Repulped and made into paper products.",
        "estimated_value": 0.05,
    },
    "plastic": {
        "waste_name": "Plastic",
        "category": "Recyclable",
        "material_type": "Common PET/HDPE packaging plastic",
        "recyclability": True,
        "carbon_impact": 1.5,
        "disposal_method": "Empty, rinse, and place in the plastics recycling stream.",
        "nearby_recycling_method": "Washed, shredded, pelletized, and remolded.",
        "estimated_value": 0.12,
    },
    "trash": {
        "waste_name": "Trash",
        "category": "Residual Waste",
        "material_type": "Non-recyclable or contaminated mixed waste",
        "recyclability": False,
        "carbon_impact": 0.0,
        "disposal_method": "Place in residual waste. Remove recyclable parts first when possible.",
        "nearby_recycling_method": "Not suitable for standard material recycling.",
        "estimated_value": 0.0,
    },
}

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")


def get_class_names():
    if CLASS_NAMES_PATH.exists():
        return [line.strip() for line in CLASS_NAMES_PATH.read_text().splitlines() if line.strip()]
    if DATASET_DIR.exists():
        names = sorted(p.name for p in DATASET_DIR.iterdir() if p.is_dir())
        if names:
            return names
    return TRASHNET_CLASSES


CLASSES = get_class_names()


def build_model(num_classes: int):
    model = models.mobilenet_v3_large(weights=None)
    in_features = model.classifier[3].in_features
    model.classifier[3] = nn.Linear(in_features, num_classes)
    return model


class WasteClassifier:
    def __init__(self):
        self.class_names = CLASSES
        self.model_ready = WEIGHTS_PATH.exists()
        self.model = self._load_model()
        self.transform = transforms.Compose(
            [
                transforms.Resize((224, 224)),
                transforms.ToTensor(),
                transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
            ]
        )

    def _load_model(self):
        model = build_model(len(self.class_names))
        if not WEIGHTS_PATH.exists():
            print(f"No trained TrashNet weights found at {WEIGHTS_PATH}. Train with backend/ml/train.py first.")
            model.to(DEVICE).eval()
            return model

        checkpoint = torch.load(WEIGHTS_PATH, map_location=DEVICE)
        state_dict = checkpoint.get("model_state_dict", checkpoint) if isinstance(checkpoint, dict) else checkpoint
        model.load_state_dict(state_dict)
        model.to(DEVICE)
        model.eval()
        print(f"Loaded TrashNet classifier from {WEIGHTS_PATH}")
        return model

    def classify_image(self, image_path: str):
        if not self.model_ready:
            raise RuntimeError("TrashNet model weights are missing. Run training before classifying real waste.")

        image = Image.open(image_path).convert("RGB")
        input_tensor = self.transform(image).unsqueeze(0).to(DEVICE)

        with torch.no_grad():
            outputs = self.model(input_tensor)
            probs = torch.softmax(outputs, dim=1)[0]
            confidence, pred_idx = torch.max(probs, 0)

        class_key = self.class_names[pred_idx.item()]
        metadata = WASTE_METADATA[class_key].copy()
        metadata["class_key"] = class_key
        metadata["confidence"] = float(confidence.item())
        metadata["model_source"] = str(WEIGHTS_PATH)
        return metadata


class ObjectDetector:
    def __init__(self):
        self.classifier = WasteClassifier()

    def detect_frame(self, frame, frame_count=0):
        if not self.classifier.model_ready:
            raise RuntimeError("Live scanner requires trained TrashNet weights.")

        h, w = frame.shape[:2]
        image = Image.fromarray(frame[:, :, ::-1]).convert("RGB")
        input_tensor = self.classifier.transform(image).unsqueeze(0).to(DEVICE)

        with torch.no_grad():
            outputs = self.classifier.model(input_tensor)
            probs = torch.softmax(outputs, dim=1)[0]
            confidence, pred_idx = torch.max(probs, 0)

        class_key = self.classifier.class_names[pred_idx.item()]
        metadata = WASTE_METADATA[class_key]
        label = metadata["waste_name"]
        conf = float(confidence.item())
        detected = conf >= float(os.getenv("WASTE_CONFIDENCE_THRESHOLD", "0.35"))

        boxes = []
        if detected:
            boxes.append(
                {
                    "bbox": [0, 0, w, h],
                    "confidence": conf,
                    "label": label,
                    "tracking_id": frame_count,
                    "classification_only": True,
                }
            )

        return {
            "boxes": boxes,
            "object_count": len(boxes),
            "fps": 1.25,
            "waste_density": round(len(boxes) / max((w * h / 100000.0), 1), 3),
            "mode": "trashnet_frame_classifier",
            "top_class": label,
            "confidence": conf,
        }

    def check_littering_event(self, boxes):
        return {"violation_detected": False}
