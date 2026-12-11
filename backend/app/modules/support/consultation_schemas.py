from typing import Annotated, Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StringConstraints, model_validator

Category = Literal["lawyer", "psychologist", "counselor"]
Status = Literal[
    "submitted", "assigned", "accepted", "declined", "in_progress",
    "completed", "cancelled", "reassignment_required",
]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
Contact = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=320)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Consent(Input):
    granted: StrictBool
    share_description: StrictBool = False
    share_contact: StrictBool = False
    share_identity: StrictBool = False

    @model_validator(mode="after")
    def withdrawal_has_no_scope(self):
        if not self.granted and (self.share_description or self.share_contact or self.share_identity):
            raise ValueError("Withdrawn consent cannot include sharing permissions.")
        return self


class Create(Input):
    category: Category
    description: Text
    contact: Contact | None = None
    consent: Consent


class Version(Input):
    version: int = Field(strict=True, ge=1, le=2147483646)


class SetConsent(Version):
    consent: Consent


class SetStatus(Version):
    status: Literal["accepted", "declined", "in_progress", "completed", "reassignment_required"]


class Assign(Version):
    professional_id: str = Field(min_length=1, max_length=40)


class NoteInput(Version):
    body: Text


class ProfileInput(Input):
    active: StrictBool


class Workflow(BaseModel):
    id: str
    category: Category
    status: Status
    version: int
    created_at: str
    updated_at: str


class ConsentView(Consent):
    updated_at: str


class SurvivorSummary(Workflow):
    professional_id: str | None
    consent: ConsentView


class SurvivorView(SurvivorSummary):
    professional_alias: str | None
    description: str
    contact: str | None


class ProfessionalView(Workflow):
    description: str | None
    contact: str | None
    survivor_alias: str | None
    consent: ConsentView


class AdminView(Workflow):
    professional_id: str | None
    consent_granted: bool
    consent_updated_at: str


class EligibleProfessional(BaseModel):
    id: str
    alias: str


class NoteView(BaseModel):
    id: str
    body: str
    created_at: str


class ProfileView(BaseModel):
    professional_id: str
    category: Category
    active: bool


T = TypeVar("T")


class Data(BaseModel, Generic[T]):
    data: T


class Page(BaseModel, Generic[T]):
    items: list[T]
    has_more: bool


class AdminDetail(AdminView):
    eligible_professionals: Page[EligibleProfessional]
