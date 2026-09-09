"""Real ML inference for skin analysis.

Loads both fine-tuned MobileNetV2 models once at startup and runs them on an
uploaded photo: a 4-class skin-type classifier and a 5-attribute regression
model (targets were normalized to 0-1 during training, 0-5 in real units).
"""

import logging
from pathlib import Path

import torch
import torch.nn.functional as F
from PIL import Image
from torchvision import models as tv_models
from torchvision import transforms

logger = logging.getLogger(__name__)

MODELS_DIR = Path(__file__).parent / "models"
CLASS_NAMES = ["combination", "dry", "normal", "oily"]
ATTRIBUTE_NAMES = ["acne_severity", "excessive_oil", "redness", "dark_circles", "dehydration"]

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# Same preprocessing as training: 224x224 + ImageNet normalization.
_transform = transforms.Compose(
    [
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ]
)

_skin_type_model: tv_models.MobileNetV2 | None = None
_attribute_model: tv_models.MobileNetV2 | None = None


def _build_mobilenet(num_outputs: int) -> tv_models.MobileNetV2:
    """MobileNetV2 with the final classifier linear layer resized to num_outputs."""
    model = tv_models.mobilenet_v2(weights=None)
    in_features = model.classifier[1].in_features
    model.classifier[1] = torch.nn.Linear(in_features, num_outputs)
    return model


def load_models() -> None:
    """Load both models onto the compute device. Called once at app startup."""
    global _skin_type_model, _attribute_model

    _skin_type_model = _build_mobilenet(len(CLASS_NAMES))
    _skin_type_model.load_state_dict(torch.load(MODELS_DIR / "best_model.pth", map_location=device))
    _skin_type_model.to(device).eval()

    _attribute_model = _build_mobilenet(len(ATTRIBUTE_NAMES))
    _attribute_model.load_state_dict(torch.load(MODELS_DIR / "best_model_attr.pth", map_location=device))
    _attribute_model.to(device).eval()

    logger.info("skin-type and attribute models loaded on %s", device)


def _load_tensor(image_path: str) -> torch.Tensor:
    """Load and preprocess the photo into a batched tensor."""
    image = Image.open(image_path).convert("RGB")
    return _transform(image).unsqueeze(0).to(device)


def analyze_zones(image_path: str) -> dict:
    """Run both models on the photo.

    Returns {"skin_type": str, "confidence": float, "attributes": {name: 0-5 score}}.
    Raises ValueError if the image cannot be loaded or processed.
    """
    if _skin_type_model is None or _attribute_model is None:
        raise RuntimeError("models are not loaded; load_models() must run at startup")

    try:
        tensor = _load_tensor(image_path)
    except Exception as exc:  # PIL decode errors, truncated files, etc.
        raise ValueError(f"could not read image: {exc}") from exc

    try:
        with torch.no_grad():
            class_probs = F.softmax(_skin_type_model(tensor), dim=1)[0]
            attr_raw = _attribute_model(tensor)[0]
    except Exception as exc:
        raise ValueError(f"inference failed: {exc}") from exc

    confidence, class_idx = class_probs.max(dim=0)
    # Regression targets were trained normalized to 0-1; scale back to 0-5.
    # Clamp absorbs small out-of-range extrapolation from the linear head.
    attr_scores = (attr_raw * 5).clamp(0, 5)

    return {
        "skin_type": CLASS_NAMES[class_idx.item()],
        "confidence": round(confidence.item(), 4),
        # Full distribution so the UI can frame low-confidence readings honestly
        "probabilities": {name: round(prob.item(), 4) for name, prob in zip(CLASS_NAMES, class_probs)},
        "attributes": {name: round(score.item(), 2) for name, score in zip(ATTRIBUTE_NAMES, attr_scores)},
    }
