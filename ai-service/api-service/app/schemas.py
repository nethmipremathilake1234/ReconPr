
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str
    message: str


class MatchingRequest(BaseModel):

    reference_similarity: float = Field(ge=0, le=1)
    customer_similarity: float = Field(ge=0, le=1)
    amount_difference: float
    amount_difference_percentage: float
    date_difference_days: float
    payment_method_match: int = Field(ge=0, le=1)
    currency_match: int = Field(ge=0, le=1)
    branch_match: int = Field(ge=0, le=1)


class AnomalyRequest(BaseModel):

    payment_count: int = Field(ge=0)
    total_amount_difference: float
    closest_amount_difference: float
    amount_difference_percentage: float
    date_difference_days: float
    reference_similarity: float = Field(ge=0, le=1)
    customer_similarity: float = Field(ge=0, le=1)
    payment_method_match: int = Field(ge=0, le=1)
    currency_match: int = Field(ge=0, le=1)
    branch_match: int = Field(ge=0, le=1)
    duplicate_indicator: int = Field(ge=0, le=1)
    missing_payment_indicator: int = Field(ge=0, le=1)
