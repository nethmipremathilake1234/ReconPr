
from contextlib import asynccontextmanager

import pandas as pd
from fastapi import FastAPI, HTTPException

from app.model_loader import load_all_models
from app.schemas import (
    MatchingRequest,
    AnomalyRequest
)

# -----------------------------------------
# 1. LOAD TRAINED MODELS
# -----------------------------------------

models = {}


@asynccontextmanager
async def lifespan(app: FastAPI):

    global models

    try:
        models = load_all_models()
        print("AI models initialized successfully!")

    except Exception as error:
        print(f"Model initialization failed: {error}")
        raise

    yield

    models.clear()
    print("AI service stopped.")


# -----------------------------------------
# 2. CREATE FASTAPI APPLICATION
# -----------------------------------------

app = FastAPI(
    title="Transaction Reconciliation AI Service",
    description="AI-powered transaction matching and anomaly detection API",
    version="1.0.0",
    lifespan=lifespan
)


# -----------------------------------------
# 3. HEALTH CHECK
# -----------------------------------------

@app.get("/health")
def health_check():

    return {
        "status": "healthy",
        "message": "Transaction Reconciliation AI Service is running",
        "models_loaded": list(models.keys())
    }


# -----------------------------------------
# 4. TRANSACTION MATCHING
# -----------------------------------------

@app.post("/predict/matching")
def predict_matching(request: MatchingRequest):

    try:

        model_package = models["matching"]
        model = model_package["model"]

        features = model_package["features"] or [
            "reference_similarity",
            "customer_similarity",
            "amount_difference",
            "amount_difference_percentage",
            "date_difference_days",
            "payment_method_match",
            "currency_match",
            "branch_match"
        ]

        input_data = pd.DataFrame(
            [request.model_dump()]
        )

        input_data = input_data[features]

        prediction = int(model.predict(input_data)[0])

        probability = None

        if hasattr(model, "predict_proba"):
            probability = float(
                model.predict_proba(input_data)[0][1]
            )

        return {
            "success": True,
            "prediction": prediction,
            "result": (
                "Potential Match"
                if prediction == 1
                else "Unrelated Candidate"
            ),
            "match_probability": probability
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Matching prediction failed: {str(error)}"
        )


# -----------------------------------------
# 5. SUPERVISED ANOMALY DETECTION
# -----------------------------------------

@app.post("/predict/anomaly")
def predict_anomaly(request: AnomalyRequest):

    try:

        model_package = models["supervised_anomaly"]

        model = model_package["model"]
        features = model_package["features"]

        input_data = pd.DataFrame(
            [request.model_dump()]
        )

        input_data = input_data[features]

        prediction = int(model.predict(input_data)[0])

        probability = float(
            model.predict_proba(input_data)[0][1]
        )

        return {
            "success": True,
            "prediction": prediction,
            "result": (
                "Anomaly Detected"
                if prediction == 1
                else "Normal Transaction"
            ),
            "anomaly_probability": probability
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Anomaly prediction failed: {str(error)}"
        )


# -----------------------------------------
# 6. ISOLATION FOREST DETECTION
# -----------------------------------------

def get_isolation_prediction(input_data):

    package = models["isolation_forest"]

    model = package["model"]
    features = package["features"]
    threshold = package["threshold"]

    if features is None or threshold is None:
        raise ValueError(
            "Isolation Forest model package is missing features or threshold."
        )

    input_data = input_data[features]

    # Same score convention used during training.
    anomaly_score = float(
        -model.decision_function(input_data)[0]
    )

    prediction = int(anomaly_score > threshold)

    return prediction, anomaly_score


# -----------------------------------------
# 7. HYBRID ANOMALY DETECTION
# -----------------------------------------

@app.post("/predict/hybrid")
def predict_hybrid(request: AnomalyRequest):

    try:

        input_data = pd.DataFrame(
            [request.model_dump()]
        )

        # Supervised model
        supervised_package = models["supervised_anomaly"]

        supervised_model = supervised_package["model"]

        supervised_features = supervised_package["features"]

        supervised_input = input_data[
            supervised_features
        ]

        supervised_prediction = int(
            supervised_model.predict(supervised_input)[0]
        )

        supervised_probability = float(
            supervised_model.predict_proba(
                supervised_input
            )[0][1]
        )

        # Isolation Forest
        isolation_prediction, isolation_score = (
            get_isolation_prediction(input_data)
        )

        # Business rules
        rule_prediction = int(
            request.payment_count == 0
            or request.payment_count > 1
            or abs(request.total_amount_difference) > 0.50
            or abs(request.date_difference_days) > 1
        )

        # Combine signals without hiding individual results.
        flags = [
            rule_prediction,
            isolation_prediction,
            supervised_prediction
        ]

        anomaly_votes = sum(flags)

        if anomaly_votes == 0:
            decision = "Normal"
        elif anomaly_votes == 1:
            decision = "Anomaly - Review Required"
        else:
            decision = "Multiple Detectors Flagged Anomaly"

        return {
            "success": True,
            "hybrid_decision": decision,
            "requires_review": anomaly_votes > 0,
            "detector_results": {
                "rule_based": rule_prediction,
                "isolation_forest": isolation_prediction,
                "supervised_random_forest": supervised_prediction
            },
            "anomaly_votes": anomaly_votes,
            "supervised_probability": supervised_probability,
            "isolation_anomaly_score": isolation_score
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Hybrid prediction failed: {str(error)}"
        )


# -----------------------------------------
# 8. BATCH HYBRID ANOMALY DETECTION
# -----------------------------------------

@app.post("/predict/hybrid/batch")
def predict_hybrid_batch(requests: list[AnomalyRequest]):

    try:

        if not requests:
            raise HTTPException(
                status_code=400,
                detail="At least one transaction is required."
            )

        if len(requests) > 1000:
            raise HTTPException(
                status_code=400,
                detail="Maximum batch size is 1000 transactions."
            )

        # Convert all transactions into one DataFrame.
        input_data = pd.DataFrame(
            [request.model_dump() for request in requests]
        )

        # -------------------------------------
        # 1. SUPERVISED RANDOM FOREST
        # -------------------------------------

        supervised_package = models["supervised_anomaly"]

        supervised_model = supervised_package["model"]

        supervised_features = supervised_package["features"]

        supervised_input = input_data[supervised_features]

        supervised_predictions = supervised_model.predict(
            supervised_input
        )

        supervised_probabilities = supervised_model.predict_proba(
            supervised_input
        )[:, 1]

        # -------------------------------------
        # 2. ISOLATION FOREST
        # -------------------------------------

        isolation_package = models["isolation_forest"]

        isolation_model = isolation_package["model"]

        isolation_features = isolation_package["features"]

        isolation_threshold = isolation_package["threshold"]

        if isolation_features is None or isolation_threshold is None:
            raise ValueError(
                "Isolation Forest model package is missing features or threshold."
            )

        isolation_input = input_data[isolation_features]

        isolation_scores = -isolation_model.decision_function(
            isolation_input
        )

        isolation_predictions = (
            isolation_scores > isolation_threshold
        ).astype(int)

        # -------------------------------------
        # 3. RULE-BASED DETECTION
        # -------------------------------------

        rule_predictions = []

        for request in requests:

            rule_prediction = int(
                request.payment_count == 0
                or request.payment_count > 1
                or abs(request.total_amount_difference) > 0.50
                or abs(request.date_difference_days) > 1
            )

            rule_predictions.append(rule_prediction)

        # -------------------------------------
        # 4. COMBINE ALL DETECTORS
        # -------------------------------------

        results = []

        for index in range(len(requests)):

            rule_prediction = int(
                rule_predictions[index]
            )

            isolation_prediction = int(
                isolation_predictions[index]
            )

            supervised_prediction = int(
                supervised_predictions[index]
            )

            supervised_probability = float(
                supervised_probabilities[index]
            )

            isolation_score = float(
                isolation_scores[index]
            )

            anomaly_votes = (
                rule_prediction
                + isolation_prediction
                + supervised_prediction
            )

            if anomaly_votes == 0:
                decision = "Normal"

            elif anomaly_votes == 1:
                decision = "Anomaly - Review Required"

            else:
                decision = "Multiple Detectors Flagged Anomaly"

            results.append({
                "index": index,
                "success": True,
                "hybrid_decision": decision,
                "requires_review": anomaly_votes > 0,

                "detector_results": {
                    "rule_based": rule_prediction,
                    "isolation_forest": isolation_prediction,
                    "supervised_random_forest": supervised_prediction
                },

                "anomaly_votes": anomaly_votes,
                "supervised_probability": supervised_probability,
                "isolation_anomaly_score": isolation_score
            })

        return {
            "success": True,
            "total_processed": len(requests),
            "results": results
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Batch hybrid prediction failed: {str(error)}"
        )
