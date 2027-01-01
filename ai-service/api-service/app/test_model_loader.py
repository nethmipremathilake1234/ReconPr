
from app.model_loader import load_all_models

models = load_all_models()

print("\nLoaded models:")

for name, package in models.items():

    print(f"\nModel: {name}")
    print("Model type:", type(package["model"]).__name__)
    print("Features:", package["features"])

    if package["threshold"] is not None:
        print("Threshold:", package["threshold"])

print("\nModel loader test completed successfully!")
