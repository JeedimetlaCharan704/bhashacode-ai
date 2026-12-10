import os
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DOCS_DIR = os.path.join(BASE_DIR, "docs")
os.makedirs(DOCS_DIR, exist_ok=True)

ARCH_IMG = os.path.join(DOCS_DIR, "sih_arch_flow.png")
BANNER_IMG = os.path.join(DOCS_DIR, "hackathon_banner.jpg")
LIVE_SHOT = r"C:\Users\sudha\.gemini\antigravity\brain\4a854d82-8a36-4e6e-834d-5c806192b06d\scratch\bhashacode_web3_live.png"
OUT_PPTX = os.path.join(DOCS_DIR, "BHASHACODE_AI_HACKATHON_DECK.pptx")
OUT_PDF = os.path.join(DOCS_DIR, "BHASHACODE_AI_HACKATHON_DECK.pdf")

NAVY = RGBColor(0x0F, 0x17, 0x2A)
TEAL = RGBColor(0x0F, 0x76, 0x6E)
SAFFRON = RGBColor(0xEA, 0x58, 0x0C)
GREEN = RGBColor(0x15, 0x80, 0x3D)
SLATE = RGBColor(0x33, 0x41, 0x55)
MUTED = RGBColor(0x64, 0x74, 0x8B)
BG_PAPER = RGBColor(0xFA, 0xFA, 0xF8)
CARD_BG = RGBColor(0xFF, 0xFF, 0xFF)
BORDER_GRAY = RGBColor(0xCB, 0xD5, 0xE1)
TEAL_LIGHT = RGBColor(0xF0, 0xFD, 0xFA)
AMBER_LIGHT = RGBColor(0xFF, 0xF7, 0xED)
ROSE_LIGHT = RGBColor(0xFE, 0xF2, 0xF2)


def make_arch_diagram():
    fig, ax = plt.subplots(figsize=(7.6, 4.2), dpi=300)
    ax.set_xlim(0, 7.6)
    ax.set_ylim(0, 4.2)
    ax.axis("off")
    fig.patch.set_facecolor("#FFFFFF")

    ax.text(3.8, 3.92, "BhashaCode AI — End-to-End Execution Flowchart", ha="center", fontsize=11, fontweight="bold", color="#0F172A")

    boxes = [
        (0.3, 2.85, 3.2, 0.78, "#FFF7ED", "#EA580C", "1. Multilingual Input (Text / Voice)", "Telugu, Hindi, Tenglish, Hinglish, English\nWeb Speech ASR (te-IN / hi-IN / en-IN)"),
        (4.1, 2.85, 3.2, 0.78, "#F0FDFA", "#0F766E", "2. AI + Regional NLU Translator", "Groq / xAI Grok LPU + Fallback NLU\nGenerates Python + Native Line Explanation"),
        (0.3, 1.55, 3.2, 0.78, "#FEF2F2", "#DC2626", "3. AST Restricted Python Sandbox", "Zero exec() / eval(); Max 2,500 Steps\nBlocks import os, open(), __dunder__"),
        (4.1, 1.55, 3.2, 0.78, "#EFF6FF", "#1D4ED8", "4. Web3 P2P Credits (0% Cut)", "Phantom (Solana) + Base Sepolia (EIP-712)\nTransparent Token Metering & Direct P2P"),
        (1.4, 0.25, 4.8, 0.78, "#ECFDF5", "#15803D", "5. Safe Output + Interactive Q&A", "Live Output Console + Telugu/Hindi Tips + Practice Challenges")
    ]
    for x, y, w, h, fc, ec, t, sub in boxes:
        r = patches.FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.04", facecolor=fc, edgecolor=ec, lw=1.4)
        ax.add_patch(r)
        ax.text(x + w / 2, y + h - 0.23, t, ha="center", va="center", fontsize=8.5, fontweight="bold", color="#0F172A")
        ax.text(x + w / 2, y + 0.24, sub, ha="center", va="center", fontsize=7.0, color="#334155")

    ax.annotate("", xy=(4.05, 3.24), xytext=(3.55, 3.24), arrowprops=dict(arrowstyle="->", lw=1.6, color="#334155"))
    ax.annotate("", xy=(1.9, 2.38), xytext=(5.1, 2.82), arrowprops=dict(arrowstyle="->", lw=1.5, color="#334155"))
    ax.annotate("", xy=(4.05, 1.94), xytext=(3.55, 1.94), arrowprops=dict(arrowstyle="->", lw=1.5, color="#334155"))
    ax.annotate("", xy=(3.0, 1.07), xytext=(1.9, 1.52), arrowprops=dict(arrowstyle="->", lw=1.6, color="#15803D"))
    ax.annotate("", xy=(4.6, 1.07), xytext=(5.7, 1.52), arrowprops=dict(arrowstyle="->", lw=1.5, color="#1D4ED8"))

    plt.tight_layout()
    plt.savefig(ARCH_IMG, dpi=300, bbox_inches="tight")
    plt.close()


def set_bg(slide, color=BG_PAPER):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_tricolor_bar(slide):
    for i, col in enumerate([SAFFRON, RGBColor(0xE2, 0xE8, 0xF0), GREEN]):
        bar = slide.shapes.add_shape(1, Inches(0.45 + i * 4.14), Inches(0.18), Inches(4.14), Inches(0.06))
        bar.fill.solid()
        bar.fill.fore_color.rgb = col
        bar.line.fill.background()


def add_header(slide, slide_num, title, subtitle=""):
    add_tricolor_bar(slide)
    tb = slide.shapes.add_textbox(Inches(0.45), Inches(0.32), Inches(9.3), Inches(0.75))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    r1 = p.add_run()
    r1.text = title
    r1.font.name = "Calibri"
    r1.font.size = Pt(22)
    r1.font.bold = True
    r1.font.color.rgb = NAVY

    if subtitle:
        p2 = tf.add_paragraph()
        r2 = p2.add_run()
        r2.text = subtitle
        r2.font.name = "Calibri"
        r2.font.size = Pt(11.5)
        r2.font.color.rgb = MUTED

    badge = slide.shapes.add_textbox(Inches(9.6), Inches(0.35), Inches(3.28), Inches(0.4))
    btf = badge.text_frame
    bp = btf.paragraphs[0]
    bp.alignment = PP_ALIGN.RIGHT
    br = bp.add_run()
    br.text = f"BHASHA HACKATHON 2026  |  SLIDE {slide_num}/6"
    br.font.name = "Calibri"
    br.font.size = Pt(10.5)
    br.font.bold = True
    br.font.color.rgb = TEAL

    ft = slide.shapes.add_textbox(Inches(0.45), Inches(7.12), Inches(12.43), Inches(0.28))
    fp = ft.text_frame.paragraphs[0]
    fp.alignment = PP_ALIGN.RIGHT
    fr = fp.add_run()
    fr.text = f"{slide_num}  |  Bharatiya Bhasha Utsav Hackathon 2026  |  Team: Claude maxx  |  Jeedimetla Charan (241U1R3026 · CSE-DS)"
    fr.font.name = "Calibri"
    fr.font.size = Pt(9.5)
    fr.font.color.rgb = MUTED


def add_card(slide, x, y, w, h, title, bullets, accent=TEAL, bg=CARD_BG, title_size=13, body_size=11.5):
    box = slide.shapes.add_shape(1, Inches(x), Inches(y), Inches(w), Inches(h))
    box.fill.solid()
    box.fill.fore_color.rgb = bg
    box.line.color.rgb = BORDER_GRAY
    box.line.width = Pt(1)

    bar = slide.shapes.add_shape(1, Inches(x), Inches(y), Inches(0.08), Inches(h))
    bar.fill.solid()
    bar.fill.fore_color.rgb = accent
    bar.line.fill.background()

    tb = slide.shapes.add_textbox(Inches(x + 0.18), Inches(y + 0.10), Inches(w - 0.28), Inches(h - 0.18))
    tf = tb.text_frame
    tf.word_wrap = True
    p0 = tf.paragraphs[0]
    p0.space_after = Pt(6)
    r0 = p0.add_run()
    r0.text = title
    r0.font.name = "Calibri"
    r0.font.size = Pt(title_size)
    r0.font.bold = True
    r0.font.color.rgb = accent if accent != SAFFRON else NAVY

    for lead, text in bullets:
        p = tf.add_paragraph()
        p.space_after = Pt(4.5)
        if lead:
            rl = p.add_run()
            rl.text = f"• {lead}: "
            rl.font.name = "Calibri"
            rl.font.size = Pt(body_size)
            rl.font.bold = True
            rl.font.color.rgb = NAVY
            rt = p.add_run()
            rt.text = text
            rt.font.name = "Calibri"
            rt.font.size = Pt(body_size)
            rt.font.color.rgb = SLATE
        else:
            rt = p.add_run()
            rt.text = f"• {text}"
            rt.font.name = "Calibri"
            rt.font.size = Pt(body_size)
            rt.font.color.rgb = SLATE


def build_deck():
    make_arch_diagram()
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # -------------------------------------------------------------------------
    # SLIDE 1: TITLE PAGE (BHARATIYA BHASHA UTSAV HACKATHON + SIH REFERENCE FORMAT)
    # -------------------------------------------------------------------------
    s1 = prs.slides.add_slide(blank)
    set_bg(s1, CARD_BG)
    add_tricolor_bar(s1)

    hdr = s1.shapes.add_textbox(Inches(0.55), Inches(0.38), Inches(12.2), Inches(1.05))
    htf = hdr.text_frame
    htf.word_wrap = True
    p = htf.paragraphs[0]
    r = p.add_run()
    r.text = "BHARATIYA BHASHA UTSAV — HACKATHON FOR LANGUAGE APPLICATIONS AND TOOLS"
    r.font.name = "Calibri"
    r.font.size = Pt(18.5)
    r.font.bold = True
    r.font.color.rgb = SAFFRON
    p2 = htf.add_paragraph()
    r2 = p2.add_run()
    r2.text = "BhashaCode AI — Programming Without Language Barriers"
    r2.font.name = "Calibri"
    r2.font.size = Pt(24)
    r2.font.bold = True
    r2.font.color.rgb = NAVY

    # Left Column: Structured PS-25 & Team Metadata (using SIH reference layout cleanly)
    rows = [
        ("Problem Statement ID", "PS-25  (Social Impact Solutions Track)"),
        ("Problem Statement Title", "Develop an AI tutor that explains educational concepts in students' mother tongues and provides interactive questions and answers."),
        ("Theme & Category", "Indian Language AI Learning Companion (Software)"),
        ("Team Name", "Claude maxx"),
        ("Participant", "Jeedimetla Charan  |  Roll No: 241U1R3026  |  Branch: CSE-DS"),
        ("Host & Coordinator", "Aurora Higher Education and Research Academy  |  Prof. K. Ravikanth (10 Dec 2026)"),
        ("Live App & Repo", "https://bhashacode-ai.vercel.app   |   github.com/JeedimetlaCharan704/bhashacode-ai"),
    ]
    y_pos = 1.58
    for lbl, val in rows:
        h_box = 0.86 if lbl == "Problem Statement Title" else 0.64
        card = s1.shapes.add_shape(1, Inches(0.55), Inches(y_pos), Inches(7.15), Inches(h_box))
        card.fill.solid()
        card.fill.fore_color.rgb = BG_PAPER
        card.line.color.rgb = BORDER_GRAY
        tb = s1.shapes.add_textbox(Inches(0.70), Inches(y_pos + 0.09), Inches(6.85), Inches(h_box - 0.14))
        tf = tb.text_frame
        tf.word_wrap = True
        pr = tf.paragraphs[0]
        rl = pr.add_run()
        rl.text = f"{lbl}:  "
        rl.font.name = "Calibri"
        rl.font.size = Pt(11.5)
        rl.font.bold = True
        rl.font.color.rgb = TEAL
        rv = pr.add_run()
        rv.text = val
        rv.font.name = "Calibri"
        rv.font.size = Pt(11.5)
        rv.font.color.rgb = NAVY
        y_pos += h_box + 0.10

    # Right Column: Official Hackathon Banner Image
    if os.path.exists(BANNER_IMG):
        frame = s1.shapes.add_shape(1, Inches(7.90), Inches(1.58), Inches(4.90), Inches(3.75))
        frame.fill.solid()
        frame.fill.fore_color.rgb = NAVY
        frame.line.color.rgb = BORDER_GRAY
        s1.shapes.add_picture(BANNER_IMG, Inches(7.96), Inches(1.64), width=Inches(4.78))

        cap = s1.shapes.add_textbox(Inches(7.90), Inches(5.42), Inches(4.90), Inches(1.30))
        ctf = cap.text_frame
        ctf.word_wrap = True
        cp = ctf.paragraphs[0]
        cp.alignment = PP_ALIGN.CENTER
        cr = cp.add_run()
        cr.text = "Official Event: Centre for Talent Enrichment\nAurora Deemed-to-be-University · Uppal, Hyderabad\nDecember 10, 2026 | Seminar Hall"
        cr.font.name = "Calibri"
        cr.font.size = Pt(10.5)
        cr.font.color.rgb = SLATE

    # -------------------------------------------------------------------------
    # SLIDE 2: IDEA TITLE — PROPOSED SOLUTION & INNOVATION
    # -------------------------------------------------------------------------
    s2 = prs.slides.add_slide(blank)
    set_bg(s2)
    add_header(s2, 2, "IDEA: BhashaCode AI — Programming Without Language Barriers", "Multilingual Voice/Text Coding Tutor with AST-Safe Python Execution & Transparent P2P Credits")

    add_card(
        s2, 0.45, 1.22, 6.05, 2.85,
        "Proposed Solution & Prototype",
        [
            ("Multilingual Studio", "Students type or speak instructions in Telugu, Tenglish ('1 nundi 10 varaku...'), Hindi, Hinglish, or English."),
            ("AI + NLU Translation", "Groq / xAI Grok LLM + deterministic Regional NLU converts intent into clean Python code + native line-by-line explanation."),
            ("Live Safe Execution", "Custom AST-checked Restricted Sandbox executes Python safely in 1 ms without dangerous exec()/eval() calls."),
            ("Interactive Q&A Tutor", "Generates step-by-step explanations, beginner tips & interactive regional challenges with expected outputs.")
        ],
        accent=TEAL
    )

    add_card(
        s2, 6.80, 1.22, 6.08, 2.85,
        "How It Addresses PS-25",
        [
            ("Breaks English Barrier", "Regional-medium students learn loops, conditions & lists in their mother tongue first."),
            ("Understands Code-Mixing", "Handles everyday Tenglish & Hinglish queries naturally—not just strict formal Unicode."),
            ("Voice-to-Code ASR", "Built-in Web Speech API (te-IN, hi-IN, en-IN) lowers typing friction for rural/mobile learners."),
            ("Zero Hidden Fee Cuts", "Replaces opaque centralized token deductions with 0%-cut transparent Web3 metering.")
        ],
        accent=SAFFRON,
        bg=AMBER_LIGHT
    )

    add_card(
        s2, 0.45, 4.25, 12.43, 2.65,
        "Innovation & Uniqueness",
        [
            ("Zero-exec() Bounded Interpreter", "Every statement is validated against an AST whitelist (blocking import os, open(), eval(), __dunder__) with a 2,500-step cap."),
            ("1 ms Fallback NLU Determinism", "Even if external LLM quotas expire during live demos, BhashaCode AI operates continuously via built-in Telugu/Hindi/English pattern logic."),
            ("Dual Web3 P2P Ledger (0% Cut)", "Integrates Phantom (Solana Ed25519) & Base Sepolia (EIP-712 BhashaCodeMeteredCredits.sol) for 100% peer-to-peer mentor tips & metered clarity.")
        ],
        accent=GREEN,
        bg=TEAL_LIGHT
    )

    # -------------------------------------------------------------------------
    # SLIDE 3: TECHNICAL APPROACH (FLOWCHART + LIVE UI + TECH STACK)
    # -------------------------------------------------------------------------
    s3 = prs.slides.add_slide(blank)
    set_bg(s3)
    add_header(s3, 3, "TECHNICAL APPROACH & WORKING PROTOTYPE", "Architecture Flowchart, Verified Technology Stack & Live Vercel Implementation")

    s3.shapes.add_picture(ARCH_IMG, Inches(0.45), Inches(1.18), height=Inches(3.48))
    if os.path.exists(LIVE_SHOT):
        s3.shapes.add_picture(LIVE_SHOT, Inches(7.15), Inches(1.18), height=Inches(3.48))

    add_card(
        s3, 0.45, 4.90, 12.43, 2.05,
        "Technology Stack & Verified Implementation Modules",
        [
            ("Frontend & Voice", "HTML5, Tailwind CSS, Noto Sans Telugu/Devanagari typography, Web Speech API (te-IN/hi-IN) -> https://bhashacode-ai.vercel.app"),
            ("AI & Backend", "Node.js Serverless APIs (/api/translate, /api/execute, /api/challenges, /api/web3) + Groq / xAI Grok + Regional NLU Fallback"),
            ("Security & Web3", "Restricted Python AST Sandbox (api/_python_sandbox.js & sandbox/safe_python.py) + Base Sepolia Solidity Contract & Phantom Wallet")
        ],
        accent=NAVY,
        body_size=10.5
    )

    # -------------------------------------------------------------------------
    # SLIDE 4: FEASIBILITY AND VIABILITY
    # -------------------------------------------------------------------------
    s4 = prs.slides.add_slide(blank)
    set_bg(s4)
    add_header(s4, 4, "FEASIBILITY AND VIABILITY", "Proven Working Prototype Benchmarks, Risks & Mitigation Engineering")

    add_card(
        s4, 0.45, 1.22, 12.43, 1.95,
        "Proven Feasibility (Implemented, Tested & Live)",
        [
            ("Production Ready Today", "Deployed live on Vercel Edge (<1 ms NLU response) with 19/19 Node.js unit/HTTP tests and 6/6 Python AST security tests passing."),
            ("Zero-Hardware Web Delivery", "Runs on low-cost smartphones and college lab browsers without heavy GPU setup or local Python installs."),
            ("Financial & Lab Viability", "Open-weight Groq/Fallback stack + Base Sepolia testnet keeps per-student cost negligible while eliminating hidden token cuts.")
        ],
        accent=GREEN,
        bg=TEAL_LIGHT
    )

    add_card(
        s4, 0.45, 3.38, 6.05, 3.55,
        "Potential Challenges & Risks",
        [
            ("AI Code Execution Danger", "Arbitrary LLM Python outputs can contain import os, file deletion, or infinite while True loops."),
            ("Code-Mixed Dialect Diversity", "Students mix English verbs with regional scripts (Tenglish / Hinglish) inconsistently."),
            ("LLM API Rate Limits", "External AI APIs may throttle or fail during mass university lab workshops."),
            ("Opaque Credit Deductions", "Traditional AI platforms cut student tokens silently without verifiable audit trails.")
        ],
        accent=SAFFRON,
        bg=ROSE_LIGHT
    )

    add_card(
        s4, 6.80, 3.38, 6.08, 3.55,
        "Strategies to Overcome Risks",
        [
            ("AST Whitelist + Bounds", "Zero exec()/eval(); blocks imports & dunders before execution and enforces a 2,500-step budget."),
            ("Hybrid Tenglish/Hinglish Parser", "Combines script detection + phonetic keyword matching alongside optional live LLM inference."),
            ("Graceful 1 ms NLU Fallback", "Built-in Regional NLU Engine ensures uninterrupted learning if API keys are missing or throttled."),
            ("EIP-712 + Phantom P2P Proofs", "Every token tally is transparent (0% platform cut) and cryptographically signed peer-to-peer.")
        ],
        accent=TEAL
    )

    # -------------------------------------------------------------------------
    # SLIDE 5: IMPACT AND BENEFITS
    # -------------------------------------------------------------------------
    s5 = prs.slides.add_slide(blank)
    set_bg(s5)
    add_header(s5, 5, "IMPACT AND BENEFITS", "Empowering Regional-Medium Learners Across India With Safe, Mother-Tongue Coding")

    add_card(
        s5, 0.45, 1.25, 6.05, 2.70,
        "Target Audience Impact",
        [
            ("Regional-Medium Students", "Empowers first-year Engineering, Polytechnic & school students from Telugu/Hindi mediums to understand CS logic confidently."),
            ("Tier-2 & Rural Colleges", "Works cleanly in campus labs on basic browsers and low-bandwidth networks."),
            ("Peer Mentors & Tutors", "Enables regional coding tutors to earn direct 100% P2P micro-rewards without platform middlemen.")
        ],
        accent=TEAL
    )

    add_card(
        s5, 6.80, 1.25, 6.08, 2.70,
        "Social & Educational Benefits",
        [
            ("NEP 2020 Alignment", "Supports mother-tongue technical education and Bharatiya Bhasha digital inclusion goals."),
            ("Confidence Building", "Removes fear of English syntax errors by explaining every line of Python in native language."),
            ("Active Learning Loop", "Combines Listen -> Generate -> Explain Line-by-Line -> Edit Code -> Solve Challenge.")
        ],
        accent=GREEN,
        bg=TEAL_LIGHT
    )

    add_card(
        s5, 0.45, 4.18, 12.43, 2.72,
        "Economic & Ecosystem Scalability",
        [
            ("Zero Middleman Commission", "0% hidden token cuts: itemized Prompt + Completion tokens settle peer-to-peer cleanly via Phantom & Base Sepolia."),
            ("Institutional Lab Safety", "Safe AST sandbox eliminates server compromise risks during automated grading or classroom demos."),
            ("Pan-India Language Extensibility", "Modular template & prompt schema scales rapidly from Telugu & Hindi to Tamil, Kannada, Marathi, and Bengali.")
        ],
        accent=SAFFRON,
        bg=AMBER_LIGHT
    )

    # -------------------------------------------------------------------------
    # SLIDE 6: RESEARCH AND REFERENCES
    # -------------------------------------------------------------------------
    s6 = prs.slides.add_slide(blank)
    set_bg(s6)
    add_header(s6, 6, "RESEARCH AND REFERENCES", "Working Prototype Links, National Indic AI Foundations & Technical Specifications")

    add_card(
        s6, 0.45, 1.25, 12.43, 2.05,
        "Live Prototype & Open-Source Codebase (Team Claude maxx — Jeedimetla Charan, 241U1R3026, CSE-DS)",
        [
            ("Live Deployed Web App", "https://bhashacode-ai.vercel.app  (Ready for Live Jury Testing in Telugu, Hindi & English)"),
            ("GitHub Source Repository", "https://github.com/JeedimetlaCharan704/bhashacode-ai  (Includes 19/19 Node & 6/6 Python AST Tests)"),
            ("Core Smart Contract", "BhashaCodeMeteredCredits.sol — Base Sepolia (Chain ID: 84532) EIP-712 Zero-Cut P2P Settlement")
        ],
        accent=TEAL,
        bg=TEAL_LIGHT
    )

    add_card(
        s6, 0.45, 3.55, 12.43, 3.35,
        "Ecosystem Benchmarks & Technical References",
        [
            ("BHASHINI & AI4Bharat (IndicTrans2)", "National Digital Public Infrastructure & neural models for Indian regional language processing (bhashini.gov.in)."),
            ("Sarvam AI & Jugalbandi Pilots", "Demonstrated voice/conversational Indian language AI scale (49,000+ rural farmer outreach benchmark)."),
            ("Code-Mixed NLP Foundations", "Understanding Romanized regional-English code-switching (Tenglish & Hinglish) in informal queries."),
            ("Python AST & Web3 Standards", "Python Abstract Syntax Trees (docs.python.org/3/library/ast.html), EIP-712 Typed Data & Phantom Solana Docs.")
        ],
        accent=NAVY
    )

    prs.save(OUT_PPTX)
    print("Saved Hackathon PPTX:", OUT_PPTX)


def export_pdf_and_previews():
    import pymupdf
    import win32com.client

    pp = win32com.client.DispatchEx("PowerPoint.Application")
    try:
        deck = pp.Presentations.Open(os.path.abspath(OUT_PPTX), WithWindow=False)
        deck.SaveAs(os.path.abspath(OUT_PDF), 32)
        deck.Close()
    finally:
        try:
            pp.Quit()
        except Exception:
            pass

    prev_dir = os.path.join(DOCS_DIR, "sih_preview")
    os.makedirs(prev_dir, exist_ok=True)
    pdf = pymupdf.open(OUT_PDF)
    print("Exported Hackathon PDF pages:", len(pdf))
    for i in range(len(pdf)):
        pix = pdf[i].get_pixmap(dpi=130)
        pix.save(os.path.join(prev_dir, f"slide_{i+1}.png"))
    pdf.close()


if __name__ == "__main__":
    build_deck()
    export_pdf_and_previews()
