"""Local Galini evidence verification PDF."""

from html import escape
from io import BytesIO
import re

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .export import VERIFY_INSTRUCTIONS


def render_report(manifest: dict) -> bytes:
    output = BytesIO()
    document = SimpleDocTemplate(
        output, pagesize=A4, leftMargin=42, rightMargin=42,
        topMargin=58, bottomMargin=42, title="Galini Evidence Verification Report", author="Galini",
    )
    styles = getSampleStyleSheet()
    styles["Heading1"].textColor = colors.HexColor("#71374C")
    styles["Heading2"].textColor = colors.HexColor("#71374C")
    styles.add(ParagraphStyle("CustodyCell", parent=styles["BodyText"], fontSize=8, leading=11))

    def paragraph(value, style="BodyText"):
        safe = re.sub(r"[\x00-\x08\x0b-\x1f\x7f]", " ", str(value))
        # Standard PDF fonts cover Windows-1252. Escape other characters explicitly.
        safe = safe.encode("cp1252", "backslashreplace").decode("cp1252")
        return Paragraph(escape(safe).replace("\n", "<br/>"), styles[style])

    audit = manifest["audit"]
    checkpoint = audit["checkpoint_verified"]
    checkpoint_label = {True: "Verified", False: "Verification failed", None: "No verified checkpoint"}[checkpoint]
    chain_label = {True: "Valid", False: "Verification failed", None: "Unavailable"}[audit["chain_valid"]]
    story = [
        paragraph("Evidence verification report", "Heading1"),
        paragraph(f"Exported at (UTC) {manifest['exported_at_utc']}"),
        paragraph(manifest["privacy_notice"]),
        paragraph(f"Owner audit chain: {chain_label}. Checkpoint: {checkpoint_label}."),
        paragraph("Independent verification", "Heading2"),
        paragraph(
            VERIFY_INSTRUCTIONS if any(item["payloads"] for item in manifest["items"])
            else "Calculate SHA-256 for the original file and compare it with the digest printed for that "
                 "record below. For example, use Get-FileHash -Algorithm SHA256 on Windows or shasum -a 256 "
                 "where it is installed. This PDF contains no original files."
        ),
        paragraph(manifest["limitations"]),
        paragraph("Characters outside the report font are shown as Unicode escapes. The ZIP carries the original text in JSON."),
    ]
    for item in manifest["items"]:
        verification = item["verification"]
        reported = item["user_reported"]
        story.append(paragraph(item["title"] or "Evidence record", "Heading2"))
        fields = (
            ("Evidence ID", item["evidence_id"]),
            ("Category", item["category"]),
            ("Original filename", item["original_filename"]),
            ("Archive path", item["safe_export_filename"]),
            ("File size (bytes)", item["size_bytes"]),
            ("MIME type", item["mime_type"]),
            ("SHA-256", item["sha256"]),
            ("Integrity", "Matched the recorded SHA-256" if verification["result"] == "matched" else "No original file to verify"),
            ("System verification time (UTC)", verification["verified_at_utc"]),
            ("System record time (UTC)", item["system_recorded_at_utc"]),
            ("System upload time (UTC)", item["system_uploaded_at_utc"]),
            ("First verified custody upload (UTC)", item["custody_start_utc"]),
            ("User-reported incident date", reported["incident_date"]),
            ("User-reported source URL", reported["source_url"]),
            ("User-reported source reference", reported["source_reference"]),
        )
        story.extend(paragraph(f"{label}: {value if value is not None else '—'}") for label, value in fields)
        story.append(paragraph("Chain of custody", "Heading3"))
        if not item["custody_events"]:
            story.append(paragraph("No custody events available."))
            continue
        rows = [("Seq.", "Recorded at (UTC)", "Event", "Result", "Actor reference")]
        rows.extend((
            event["sequence_number"], event["system_recorded_at_utc"], event["event_type"].replace("_", " "),
            event["operation_result"], event["actor_reference"],
        ) for event in item["custody_events"])
        table = Table(
            [[paragraph(cell, "CustodyCell") for cell in row] for row in rows],
            colWidths=(33, 134, 99, 51, 182), repeatRows=1, hAlign="LEFT",
        )
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F5CDD5")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#FAF6F0")]),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        story.extend([table, Spacer(1, 12)])

    def decorate(canvas, doc):
        canvas.setFillColor(colors.HexColor("#FFF1F3"))
        canvas.rect(0, A4[1] - 42, A4[0], 42, stroke=0, fill=1)
        canvas.setFillColor(colors.HexColor("#71374C"))
        canvas.setFont("Times-Italic", 17)
        canvas.drawString(42, A4[1] - 27, "Galini  |  Evidence Vault")
        canvas.setFont("Helvetica", 9)
        canvas.drawRightString(A4[0] - 42, 25, f"Page {doc.page}")

    document.build(story, onFirstPage=decorate, onLaterPages=decorate)
    return output.getvalue()
