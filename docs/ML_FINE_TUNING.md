# Waste Classifier Fine-Tuning and Integration (SegSenseAI)

This guide explains how to fine-tune an image classifier for waste categories and integrate it into the SegSenseAI web app.

Categories:
- Biodegradable
- Plastic
- Metal
- Paper
- Glass
- Hazardous

## 1) Prepare dataset
Organize your dataset as an ImageNet-style directory structure:

dataset/
  train/
    Biodegradable/
    Plastic/
    Metal/
    Paper/
    Glass/
    Hazardous/
  val/
    Biodegradable/
    Plastic/
    Metal/
    Paper/
    Glass/
    Hazardous/

Images should be RGB, ideally > 224x224.

## 2) Fine-tune a base model (TensorFlow/Keras)

Example Keras script (runs on your machine or Colab):

```python path=null start=null
import tensorflow as tf
from tensorflow.keras import layers, models

IMG_SIZE = (224, 224)
BATCH_SIZE = 32
EPOCHS = 10
NUM_CLASSES = 6

train_ds = tf.keras.preprocessing.image_dataset_from_directory(
    'dataset/train', image_size=IMG_SIZE, batch_size=BATCH_SIZE)
val_ds = tf.keras.preprocessing.image_dataset_from_directory(
    'dataset/val', image_size=IMG_SIZE, batch_size=BATCH_SIZE)

train_ds = train_ds.prefetch(buffer_size=tf.data.AUTOTUNE)
val_ds = val_ds.prefetch(buffer_size=tf.data.AUTOTUNE)

base = tf.keras.applications.MobileNetV2(include_top=False, input_shape=IMG_SIZE + (3,), weights='imagenet')
base.trainable = False  # start with frozen base

inputs = layers.Input(shape=IMG_SIZE + (3,))
x = tf.keras.applications.mobilenet_v2.preprocess_input(inputs)
x = base(x, training=False)
x = layers.GlobalAveragePooling2D()(x)
x = layers.Dropout(0.2)(x)
outputs = layers.Dense(NUM_CLASSES, activation='softmax')(x)
model = models.Model(inputs, outputs)

model.compile(optimizer=tf.keras.optimizers.Adam(1e-3),
              loss='sparse_categorical_crossentropy',
              metrics=['accuracy'])

model.fit(train_ds, validation_data=val_ds, epochs=EPOCHS)

# Optional fine-tune: unfreeze some layers and continue training with a lower LR
base.trainable = True
for layer in base.layers[:-20]:
    layer.trainable = False
model.compile(optimizer=tf.keras.optimizers.Adam(1e-4),
              loss='sparse_categorical_crossentropy',
              metrics=['accuracy'])
model.fit(train_ds, validation_data=val_ds, epochs=5)

model.save('waste_classifier_saved_model')
```
```

## 3) Convert to TensorFlow.js

Install tfjs converter and convert the model:

```bash path=null start=null
pip install tensorflowjs
tensorflowjs_converter --input_format=tf_saved_model \
  --output_node_names='Identity' \
  --saved_model_tags=serve \
  waste_classifier_saved_model \
  tfjs_model
```

Alternatively, if you saved a Keras H5/keras model:

```bash path=null start=null
tensorflowjs_converter --input_format=keras \
  waste_classifier.h5 \
  tfjs_model
```

This outputs tfjs_model/model.json and shard files.

## 4) Integrate into the app

1. Create a folder in the web app public directory and copy your TFJS model:
   - public/model/model.json
   - public/model/group1-shard1ofN.bin ...

2. Start the dev server. App will auto-load the model if it detects /model/model.json:
   - The app attempts to HEAD /model/model.json on load.
   - If found, it initializes the TF.js classifier.

3. Prediction path (already wired):
   - Household -> ImageCapture -> predict() -> classifier.ts
   - If TFJS model is loaded, it uses it; otherwise falls back to mock predictions.

## 5) Evaluation & Improvement

- Track per-class precision/recall using a held-out validation set.
- If certain classes underperform, augment data (flip, crop, color jitter) and/or collect more samples.
- Consider unfreezing more base layers for harder classes (plastics vs. glass).
- Increase input resolution if needed (e.g., 256/299) balancing latency.
- Quantization-aware training or pruning can help with size/latency.

## 6) Optional: Object detection

For bounding boxes, this app uses OpenCV.js contour-based detection to locate the object and then classifies the ROI. For robust detection across varied backgrounds, consider training a lightweight object detection model (e.g., TensorFlow Lite/TFJS COCO-SSD style) and replacing the contour logic with model-driven boxes.

## 7) Mapping of class indices

Ensure your output index order matches the app’s WASTE_CATEGORIES in src/lib/constants.ts.
If your model’s class order differs, either reorder WASTE_CATEGORIES or map indices in classifier.ts before returning the final category.

