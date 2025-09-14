# Model Card: SegSense Waste Classifier

## Overview
A MobileNetV2-based classifier fine-tuned on mixed datasets (TrashNet + TACO) for urban waste categories.

## Intended Use
- Household guidance for waste segregation
- Municipal and agency analytics

## Datasets
- TrashNet (glass, metal, paper/cardboard, plastic, trash)
- TACO (diverse real-world litter images)
- Optional curated sets for Biodegradable and Hazardous

## Limitations
- Edge cases with visually similar materials
- Photos with poor lighting or occlusion

## Ethical Considerations
- Avoid capturing identifiable people in images
- Hazardous predictions should be accompanied by safety disclaimers

## Versioning
- ModelName: MobileNetV2-finetuned (example)
- Date: 2025-09-12

