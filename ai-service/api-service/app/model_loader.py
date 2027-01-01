
import joblib
from pathlib import Path

# -----------------------------------------
# MODEL DIRECTORY
# -----------------------------------------

BASE_DIR = Path(__file__).resolve().parents[2]

MODEL_DIR = (
    BASE_DIR
    / "ml-service"
    / "models"
)


# -----------------------------------------
# LOAD A MODEL PACKAGE
# -----------------------------------------

def load_model_package(filename):

    model_path = MODEL_DIR / filename

    if not model_path.exists():
        raise FileNotFoundError(
            f"Model file not found: {model_path}"
        )

    package = joblib.load(model_path)

    # Some training scripts save a model directly,
    # while others save a dictionary containing the model.
    if isinstance(package, dict):

        if "model" not in package:
            raise ValueError(
                f"The model package {filename} "
                "does not contain a 'model' entry."
            )

        model = package["model"]
        features = package.get("features")
        threshold = package.get("threshold")

    else:
        model = package
        features = None
        threshold = None

    return {
        "model": model,
        "features": features,
        "threshold": threshold
    }


# -----------------------------------------
# LOAD ALL THREE TRAINED MODELS
# -----------------------------------------

def load_all_models():

    models = {}

    models["matching"] = load_model_package(
        "random_forest_matching.pkl"
    )

    models["isolation_forest"] = load_model_package(
        "isolation_forest_anomaly.pkl"
    )

    models["supervised_anomaly"] = load_model_package(
        "random_forest_anomaly.pkl"
    )

    print("All AI models loaded successfully!")

    return models
