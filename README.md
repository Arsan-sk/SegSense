# Welcome 

## Project info

**URL**: https://lovable.dev/projects/5941980d-086d-4ae6-b8f9-67ba23fda568

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/5941980d-086d-4ae6-b8f9-67ba23fda568) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## Model and dataset details

- Object detection: YOLOv8n ONNX via onnxruntime-web (browser). The app first attempts to load /public/model/yolov8n.onnx; if not present, it falls back to a CDN-hosted model. Detection runs on the client.
- Classification: TensorFlow.js image classifier. If /public/model/model.json exists, the app auto-initializes it on startup and uses it to classify detected regions. Otherwise, a mock classifier is used.
- Dataset: Combined TrashNet + TACO, as referenced in public/model/eval.json and docs/ML_FINE_TUNING.md. Example class set: Biodegradable, Plastic, Metal, Paper, Glass, Hazardous.
- Training approach: MobileNetV2 fine-tuning (see docs/ML_FINE_TUNING.md for a reference pipeline). Converted to TFJS for browser inference.
- Evaluation: See public/model/eval.json for accuracy/precision/recall and confusion matrix. Example snapshot shows ~0.89 accuracy.
- UI integration: YOLO detects bounding boxes on video frames. Each detection is cropped and passed to the classifier; the primary category and confidence are displayed on the overlay, and a result card shows primary + top-3 alternatives.

## Running locally

1. Install dependencies
   - `npm install`
2. Start dev server
   - `npm run dev`
3. Optional models
   - Place your TFJS classifier under `public/model/model.json` (+ shards)
   - Place a YOLOv8 ONNX model as `public/model/yolov8n.onnx` for offline use

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS
- onnxruntime-web (browser inference)
- TensorFlow.js (browser inference)

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/5941980d-086d-4ae6-b8f9-67ba23fda568) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/tips-tricks/custom-domain#step-by-step-guide)
