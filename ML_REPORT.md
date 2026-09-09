# Skin Layers: Machine Learning Report

## Overview

This report covers the two models behind the scan feature in Skin Layers: a skin type classifier and a multi-attribute skin concern regressor. Both are MobileNetV2 backbones with transfer learning, trained on a public dataset and now running in the app's FastAPI backend.

## Motivation

Skin type drives almost every skincare purchase decision, yet most people guess at it, and guess wrong. A dermatologist visit is the reliable route but not one everyone can take. I wanted to find out whether a small, cheap, transfer-learned CNN could give a reasonable first-pass reading of skin type and a handful of specific concerns from a single photo.

## Dataset

Source: the Facial Skin Analysis and Type Classification dataset on Kaggle, which arrives pre-split into train, validation, and test sets.

For classification: 4,093 images across four skin type labels (normal, dry, oily, combination), split 2,872 train / 812 validation / 409 test.

For attributes: a richly annotated subset of 200 images (150 train / 50 validation), each scored 0 to 5 on 18 cosmetic attributes such as acne severity, pore size, redness, and dark circles. The subset links back to the main images by filename, and I had to clean up inconsistent file extensions in the original labels before the matching worked.

The classification split was imbalanced. "Combination" had only 248 training images while the other three classes had between 815 and 976 each. This shaped everything in Part 1.

## Part 1: Skin Type Classification

### Baseline

I started with a pretrained MobileNetV2 (ImageNet weights) as a frozen feature extractor and trained only a new 4-class head on top.

It scored 43% test accuracy, which looked passable for four classes until I checked per-class recall:

| Class | Recall |
|---|---|
| combination | 0.07 |
| dry | 0.58 |
| normal | 0.62 |
| oily | 0.08 |

The model had found a shortcut: predict "dry" or "normal" almost every time and collect easy accuracy while failing two of the four classes outright.

### Fixing the class imbalance

I switched to a class-weighted cross-entropy loss, with weights set by inverse frequency so mistakes on rare classes cost more.

Overall accuracy barely moved (44%), but the minority classes came alive: combination recall jumped from 0.07 to 0.53 and oily from 0.08 to 0.42. This was also the moment the original 43% fell apart as a metric. The model had never been learning to tell skin types apart; it had been counting classes.

### Fine-tuning

Next I unfroze the last four convolutional blocks of MobileNetV2 and fine-tuned them with a smaller learning rate than the head, keeping the weighted loss.

Test accuracy rose to 83%, with recall balanced between 0.77 and 0.86 across all four classes.

The training curves showed overfitting past roughly epoch 15: validation loss started climbing even as validation accuracy kept edging up. I ran it again with early stopping (5 epochs of patience on validation loss) and got 78% accuracy, a smaller train/validation gap, and higher combination recall (0.87). Neither run strictly wins. One buys accuracy, the other buys generalization and the rarer class, and that trade is worth knowing about before shipping either.

### Architecture comparison

I repeated the fine-tuning and class-weighting setup with EfficientNet-B0 instead of MobileNetV2.

| Model | Accuracy | Macro F1 | Combination Recall | Oily Recall |
|---|---|---|---|---|
| MobileNetV2 (frozen baseline) | 0.43 | 0.31 | 0.07 | 0.08 |
| MobileNetV2 (fine-tuned + weighted, early stop) | 0.78 | 0.75 | 0.87 | 0.71 |
| MobileNetV2 (fine-tuned + weighted, full run) | 0.83 | 0.81 | 0.77 | 0.84 |
| EfficientNet-B0 (fine-tuned + weighted, early stop) | 0.82 | 0.79 | 0.77 | 0.83 |

The takeaway surprised me a little: the backbone barely mattered. Once the data problems were handled, MobileNetV2 and EfficientNet-B0 landed in the same place. Almost all of the gain came from the class weighting and the unfreezing, not from the architecture.

## Part 2: Multi-Attribute Skin Concern Regression

### Why regression

Real skin rarely fits one bucket. Someone can have an oily forehead, dry cheeks, and redness around the nose at the same time, and a single label flattens all of that. Predicting several continuous scores at once keeps the nuance.

### Scope

The labeled subset is small: 150 training images covering 18 possible attributes. Spreading 150 images over 18 targets was never going to work, so I picked the 5 that are both visually distinct and most useful for skincare advice: acne severity, excessive oil, redness, dark circles, and dehydration.

### Method

Same recipe as Part 1 (pretrained MobileNetV2, frozen then fine-tuned), with the final layer swapped for a 5-output linear head and the loss changed from cross-entropy to mean squared error. Targets were normalized to 0-1 for training and scaled back to the 0-5 scale for evaluation.

### Results

Training used early stopping with 5 epochs of patience. It stopped at epoch 19, with the best checkpoint at epoch 14.

| Attribute | MAE (0-5 scale) |
|---|---|
| Acne Severity | 0.99 |
| Excessive Oil | 1.44 |
| Redness | 0.99 |
| Dark Circles | 1.06 |
| Dehydration | 1.40 |

Read this as: predictions are typically about one point off on a 0-5 scale. That is a real signal, but an imprecise one, and the app presents it that way rather than as a verdict. Validation loss bounced around a lot between epochs, which is what you would expect from a 5-output regression on 150 images.

### Searching for a bigger dataset

Before settling on this scope I looked hard for more data:

- A 3,203-image benchmark with careful annotation (8 attributes, 5 trained annotators) exists in the literature, but its raw images cannot be distributed because of biometric privacy rules.
- Commercial vendors (Nexdata, TrainingDataPro, Unidata.pro) sell larger multi-attribute collections, all behind paid licenses.
- ACNE04, a public academic dataset of 1,457 images with expert-graded acne severity, looks like the best candidate for a future focused, acne-only model.

Open, richly annotated dermatological images are genuinely scarce. That constraint set the scope of this part, and it is worth saying plainly rather than dressing up.

## Integration

Both trained models are exported and loaded in the app's FastAPI backend, where they replaced a placeholder mock function. An upload gets classified for skin type and scored on the five attributes, results are stored per scan in SQLite, and the frontend renders them with the model's confidence shown honestly.

One current limitation: both models see the whole face, not zones. The forehead and cheeks get one shared reading. Per-zone inference would mean cropping around facial landmarks (the frontend already detects them for its educational overlay) and running each crop separately, which is planned future work.

## Limitations

- The datasets are small: a few thousand images for classification and about 150 for regression. That caps achievable accuracy and generalization.
- Labels come from a crowd-labeled Kaggle dataset, not dermatologist-verified ground truth, so some label noise is built in.
- Each configuration was trained once. Averaging runs over several seeds would make the comparisons sturdier.
- I did not run any fairness or bias evaluation across skin tones. Given the known track record of skin AI models on darker skin tones, this is a real gap, not a formality.
- Predictions are whole-face while the app's whole UI concept is built around facial zones.

## Future work

- Per-zone inference using landmark-based cropping
- Bias evaluation across the Fitzpatrick skin tone scale
- A larger regression dataset (ACNE04 for an acne-severity focus)
- Multi-seed runs for sturdier numbers
- Grad-CAM visualizations to see what the models actually attend to
