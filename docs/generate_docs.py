import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_ORIENT
import os

DOCS_DIR = os.path.dirname(os.path.abspath(__file__))

def style_doc(doc, title_text):
    """Apply common styling to document"""
    # Set default font
    style = doc.styles['Normal']
    font = style.font
    font.name = 'Calibri'
    font.size = Pt(11)

    # Set margins
    for section in doc.sections:
        section.top_margin = Cm(2.54)
        section.bottom_margin = Cm(2.54)
        section.left_margin = Cm(2.54)
        section.right_margin = Cm(2.54)

    return doc

def add_title_page(doc, title, subtitle="Tourism Office Management System"):
    for _ in range(6):
        doc.add_paragraph("")

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(title)
    run.bold = True
    run.font.size = Pt(28)
    run.font.color.rgb = RGBColor(0, 51, 102)

    p2 = doc.add_paragraph()
    p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run2 = p2.add_run(subtitle)
    run2.font.size = Pt(16)
    run2.font.color.rgb = RGBColor(100, 100, 100)

    doc.add_paragraph("")

    p3 = doc.add_paragraph()
    p3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run3 = p3.add_run("نظام المكتب السياحي المتكامل")
    run3.font.size = Pt(14)
    run3.font.color.rgb = RGBColor(100, 100, 100)

    for _ in range(4):
        doc.add_paragraph("")

    info = doc.add_paragraph()
    info.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run_info = info.add_run("Backend Documentation\nNode.js + Express + MySQL + Sequelize")
    run_info.font.size = Pt(12)
    run_info.font.color.rgb = RGBColor(120, 120, 120)

    doc.add_page_break()

def add_heading_styled(doc, text, level=1):
    h = doc.add_heading(text, level=level)
    for run in h.runs:
        run.font.color.rgb = RGBColor(0, 51, 102)
    return h

def add_code_block(doc, code, language="javascript"):
    p = doc.add_paragraph()
    run = p.add_run(code)
    run.font.name = 'Consolas'
    run.font.size = Pt(9)
    p.paragraph_format.left_indent = Cm(1)
    pf = p.paragraph_format
    pf.space_before = Pt(6)
    pf.space_after = Pt(6)
    return p

def add_table(doc, headers, rows):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = 'Light Grid Accent 1'
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    # Headers
    for i, header in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = header
        for paragraph in cell.paragraphs:
            for run in paragraph.runs:
                run.bold = True
                run.font.size = Pt(10)

    # Data rows
    for r_idx, row in enumerate(rows):
        for c_idx, value in enumerate(row):
            cell = table.rows[r_idx + 1].cells[c_idx]
            cell.text = str(value)
            for paragraph in cell.paragraphs:
                for run in paragraph.runs:
                    run.font.size = Pt(10)

    doc.add_paragraph("")
    return table


# ============================================================
# DOCUMENT 1: System Overview & Architecture
# ============================================================
def create_doc1():
    doc = Document()
    style_doc(doc, "System Overview & Architecture")
    add_title_page(doc, "System Overview\n& Architecture")

    # Table of Contents
    add_heading_styled(doc, "Table of Contents", 1)
    toc_items = [
        "1. Project Overview",
        "2. System Architecture",
        "3. Technology Stack",
        "4. Project Structure",
        "5. Design Patterns",
        "6. Middleware Pipeline",
        "7. Security Architecture",
        "8. Non-Functional Requirements",
    ]
    for item in toc_items:
        doc.add_paragraph(item, style='List Number')
    doc.add_page_break()

    # 1. Project Overview
    add_heading_styled(doc, "1. Project Overview", 1)
    doc.add_paragraph(
        "The Tourism Office Management System is a comprehensive platform designed to digitize "
        "tourism operations in Syria. It provides a seamless booking experience for customers "
        "and a full-featured admin dashboard for office management."
    )

    add_heading_styled(doc, "1.1 Project Goals", 2)
    goals = [
        "Provide an electronic platform to display trips, packages, and tourism services",
        "Automate the complete booking and payment cycle with tracking",
        "Support electronic payment via Syrian bank cards (SamaPay/SELECTSystem)",
        "Provide accurate reports and statistics for administrative decisions",
        "Full support for Arabic (RTL) and English languages",
    ]
    for g in goals:
        doc.add_paragraph(g, style='List Bullet')

    add_heading_styled(doc, "1.2 System Actors", 2)
    add_table(doc,
        ["Actor", "Role", "Key Capabilities"],
        [
            ["Customer", "End user", "Browse trips, book, pay via SamaPay, review, favorites, notifications"],
            ["Employee", "Staff member", "Manage trips/packages/hotels, process bookings, view reports"],
            ["Admin", "System administrator", "Full access: user management, audit logs, reports, refunds, CRM"],
            ["SamaPay", "Payment gateway", "Process card payments, send callbacks, handle refunds"],
        ]
    )

    # 2. System Architecture
    add_heading_styled(doc, "2. System Architecture", 1)
    doc.add_paragraph(
        "The system follows a layered monolithic architecture with clear separation of concerns. "
        "The backend is built with Node.js and Express.js following the MVC + Service Layer pattern."
    )

    add_heading_styled(doc, "2.1 Architecture Layers", 2)
    add_table(doc,
        ["Layer", "Responsibility", "Implementation"],
        [
            ["Presentation", "HTTP request/response handling", "Express.js Routes + Controllers"],
            ["Business Logic", "Core business rules and workflows", "Service Layer classes"],
            ["Data Access", "Database operations abstraction", "Sequelize ORM Models"],
            ["Infrastructure", "Cross-cutting concerns", "Middleware (auth, validation, audit, rate-limit)"],
        ]
    )

    add_heading_styled(doc, "2.2 Request Flow", 2)
    doc.add_paragraph(
        "Every HTTP request flows through the following pipeline:"
    )
    flow_steps = [
        "Client sends HTTP request to Express server",
        "Helmet.js adds security headers (CSP, HSTS, X-Frame-Options)",
        "CORS middleware validates the origin",
        "Rate Limiter checks request frequency per IP",
        "Body Parser extracts JSON/form data",
        "Route matching directs to the appropriate router",
        "Authentication middleware verifies JWT token (if required)",
        "Authorization middleware checks user role (RBAC)",
        "Validation middleware validates input against Joi schema",
        "Audit middleware captures old values for change tracking",
        "Controller receives the request and calls the Service",
        "Service executes business logic with database transactions",
        "Response is sent back through the middleware chain",
        "Error Handler catches any errors and returns standardized error response",
    ]
    for i, step in enumerate(flow_steps, 1):
        doc.add_paragraph(f"{i}. {step}")

    # 3. Technology Stack
    add_heading_styled(doc, "3. Technology Stack", 1)

    add_heading_styled(doc, "3.1 Backend Technologies", 2)
    add_table(doc,
        ["Technology", "Purpose", "Why Chosen"],
        [
            ["Node.js", "Runtime environment", "High performance, non-blocking I/O, excellent for real-time apps"],
            ["Express.js 4", "API framework", "Lightweight, flexible, rich middleware ecosystem"],
            ["Sequelize 6", "ORM", "Full MySQL support, migrations, transactions, eager loading"],
            ["Socket.io", "Real-time communication", "WebSocket for notifications and live updates"],
            ["JWT", "Authentication", "Stateless auth with access + refresh token rotation"],
            ["Bcrypt.js", "Password hashing", "Adaptive hashing with 12 salt rounds"],
            ["Joi", "Input validation", "Schema-based validation with detailed error messages"],
            ["Winston", "Logging", "Structured logging with multiple outputs (file, console)"],
            ["Bull", "Job queue", "Redis-backed queue for emails, reports, cleanup tasks"],
            ["Helmet.js", "HTTP security", "Security headers (CSP, HSTS, X-Frame-Options)"],
            ["express-rate-limit", "Rate limiting", "Per-IP rate limiting with Redis store"],
            ["Multer", "File upload", "Disk storage for trip/hotel images and avatars"],
            ["Axios", "HTTP client", "For SamaPay API integration"],
        ]
    )

    add_heading_styled(doc, "3.2 Database & Infrastructure", 2)
    add_table(doc,
        ["Technology", "Purpose", "Why Chosen"],
        [
            ["MySQL 8.0", "Primary database", "ACID compliance, JSON support, CTEs, mature ecosystem"],
            ["Redis", "Cache & sessions", "Session store, rate limiter backend, job queue"],
            ["Docker", "Containerization", "Reproducible environments, docker-compose for local dev"],
            ["PM2", "Process manager", "Cluster mode, auto-restart, zero-downtime reload"],
            ["Nginx", "Reverse proxy", "SSL termination, load balancing, static file serving, gzip"],
        ]
    )

    # 4. Project Structure
    add_heading_styled(doc, "4. Project Structure", 1)
    structure = """project_one/
├── src/
│   ├── app.js                    # Application entry point + Socket.io setup
│   ├── config/
│   │   └── database.js           # Sequelize + MySQL configuration
│   ├── models/                   # 14 Sequelize models
│   │   ├── index.js              # Model registry + all associations
│   │   ├── User.js               # Users (customer/employee/admin)
│   │   ├── Category.js           # Trip categories
│   │   ├── Destination.js        # Travel destinations
│   │   ├── Trip.js               # Tourism trips
│   │   ├── TripImage.js          # Trip photo gallery
│   │   ├── TripProgram.js        # Daily itinerary
│   │   ├── Hotel.js              # Hotel listings
│   │   ├── Transport.js          # Transport vehicles
│   │   ├── Package.js            # Tourism packages
│   │   ├── PackageTrip.js        # Package ↔ Trip junction
│   │   ├── PackageHotel.js       # Package ↔ Hotel junction
│   │   ├── PackageTransport.js   # Package ↔ Transport junction
│   │   ├── Booking.js            # Customer bookings
│   │   ├── Payment.js            # SamaPay payment records
│   │   ├── Review.js             # Ratings & reviews
│   │   ├── Favorite.js           # Wishlist/favorites
│   │   ├── Notification.js       # User notifications
│   │   ├── AuditLog.js           # Admin action audit trail
│   │   └── Article.js            # Blog/content articles
│   ├── controllers/              # 11 request handlers
│   ├── services/                 # 6 business logic services
│   ├── routes/                   # 14 route definitions
│   ├── middleware/               # 5 middleware modules
│   ├── validators/               # 7 Joi validation schemas
│   ├── utils/                    # Logger, ApiError, helpers
│   ├── seeders/                  # Database seed scripts
│   └── jobs/                     # Background job definitions
├── uploads/                      # File upload storage
│   ├── trips/                    # Trip images
│   ├── hotels/                   # Hotel images
│   ├── articles/                 # Article images
│   └── avatars/                  # User avatars
├── logs/                         # Winston log files
├── docs/                         # Documentation (this folder)
├── .env                          # Environment variables
├── .env.example                  # Environment template
├── package.json                  # Node.js dependencies
└── Tourism_System_API.postman_collection.json  # Postman collection"""

    add_code_block(doc, structure)

    # 5. Design Patterns
    add_heading_styled(doc, "5. Design Patterns Used", 1)
    add_table(doc,
        ["Pattern", "Description", "Implementation"],
        [
            ["Repository Pattern", "Abstracts database operations behind a unified interface", "Sequelize ORM handles all DB operations via Model classes"],
            ["Service Layer", "Dedicated service classes encapsulate business rules", "auth.service.js, trip.service.js, booking.service.js, etc."],
            ["Middleware Chain", "Sequential request processing pipeline", "Rate limit → CORS → Auth → Validate → Audit → Controller → Error Handler"],
            ["Event-Driven", "Real-time notifications via events", "Socket.io for live notifications, Bull queue for background jobs"],
            ["Server-Side Cache", "Cache frequently accessed data with TTL", "Redis for sessions, rate limiting, and data caching"],
            ["Optimistic Locking", "Prevent concurrent booking conflicts", "Version field on Trip/Package/Booking models"],
        ]
    )

    # 6. Middleware Pipeline
    add_heading_styled(doc, "6. Middleware Pipeline", 1)
    add_table(doc,
        ["Middleware", "File", "Purpose"],
        [
            ["Helmet.js", "app.js (built-in)", "Adds security HTTP headers"],
            ["CORS", "app.js (built-in)", "Controls cross-origin access from frontend"],
            ["Rate Limiter", "app.js (built-in)", "100 req/15min general, 20 req/15min for auth"],
            ["Body Parser", "app.js (built-in)", "Parses JSON and URL-encoded request bodies"],
            ["Morgan", "app.js (built-in)", "HTTP request logging in development"],
            ["Authentication", "middleware/auth.js", "Verifies JWT access tokens"],
            ["Authorization", "middleware/auth.js", "RBAC role checking (admin, employee, customer)"],
            ["Validation", "middleware/validate.js", "Joi schema validation for body/query/params"],
            ["Audit Log", "middleware/audit.js", "Captures old/new values for admin action tracking"],
            ["File Upload", "middleware/upload.js", "Multer disk storage for images"],
            ["Error Handler", "middleware/errorHandler.js", "Catches all errors, returns standardized JSON"],
        ]
    )

    # 7. Security Architecture
    add_heading_styled(doc, "7. Security Architecture", 1)
    doc.add_paragraph(
        "The system implements a defense-in-depth security model with four layers:"
    )

    add_heading_styled(doc, "7.1 Network Security", 2)
    items = [
        "WAF (Web Application Firewall) protection at infrastructure level",
        "DDoS protection via rate limiting and Nginx",
        "TLS 1.2+ enforced for all connections (especially SamaPay)",
        "IP whitelisting for SamaPay callback endpoint",
    ]
    for item in items:
        doc.add_paragraph(item, style='List Bullet')

    add_heading_styled(doc, "7.2 Application Security", 2)
    items = [
        "Input validation on all endpoints using Joi schemas",
        "Rate limiting: 100 requests per 15 minutes globally, 20 for auth endpoints",
        "CSRF protection via SameSite cookies and CORS configuration",
        "Helmet.js security headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options)",
        "File upload validation: only images (jpg, png, gif, webp), max 5MB",
    ]
    for item in items:
        doc.add_paragraph(item, style='List Bullet')

    add_heading_styled(doc, "7.3 Authentication & Authorization", 2)
    items = [
        "JWT access tokens (15-minute expiry) + refresh tokens (7-day expiry)",
        "Bcrypt password hashing with 12 salt rounds",
        "RBAC with three roles: customer, employee, admin",
        "Brute force protection: account locked after 5 failed attempts for 30 minutes",
        "Token rotation on refresh to prevent token reuse attacks",
    ]
    for item in items:
        doc.add_paragraph(item, style='List Bullet')

    add_heading_styled(doc, "7.4 Data Security", 2)
    items = [
        "Parameterized queries via Sequelize ORM prevent SQL injection",
        "Sensitive data (passwords, tokens) excluded from API responses",
        "Immutable audit logs for forensic analysis",
        "Idempotency keys on all payment operations prevent double-processing",
        "Environment variables for secrets (never in source code)",
    ]
    for item in items:
        doc.add_paragraph(item, style='List Bullet')

    # 8. Non-Functional Requirements
    add_heading_styled(doc, "8. Non-Functional Requirements", 1)
    add_table(doc,
        ["Requirement", "Target", "How Achieved"],
        [
            ["Performance", "< 2s response time (P95)", "Redis caching, DB indexing, connection pooling (min:5, max:20)"],
            ["Scalability", "Horizontal scaling ready", "Stateless API design, Redis sessions, service layer separation"],
            ["Availability", "99%+ uptime", "PM2 cluster mode, auto-restart, health check endpoints"],
            ["Compatibility", "All modern browsers", "RESTful JSON API, CORS configured for frontend"],
            ["Auditability", "Full admin action tracking", "Immutable audit logs with user, action, entity, timestamp, IP"],
            ["Data Integrity", "No double-processing", "Idempotency keys, DB transactions, optimistic locking"],
            ["i18n", "Arabic RTL + English", "Dual-language fields (name_ar/name_en) on all content models"],
        ]
    )

    doc.save(os.path.join(DOCS_DIR, '01_System_Overview_Architecture.docx'))
    print("Created: 01_System_Overview_Architecture.docx")


# ============================================================
# DOCUMENT 2: Database Design
# ============================================================
def create_doc2():
    doc = Document()
    style_doc(doc, "Database Design")
    add_title_page(doc, "Database Design\n& Schema Documentation")

    add_heading_styled(doc, "Table of Contents", 1)
    toc = [
        "1. Database Overview",
        "2. Entity Relationship Diagram (ERD)",
        "3. Table Schemas",
        "4. Relationships & Associations",
        "5. Indexing Strategy",
        "6. Data Integrity & Constraints",
    ]
    for item in toc:
        doc.add_paragraph(item, style='List Number')
    doc.add_page_break()

    # 1. Database Overview
    add_heading_styled(doc, "1. Database Overview", 1)
    doc.add_paragraph(
        "The system uses MySQL 8.0 as the primary relational database. The schema is managed "
        "by Sequelize ORM with automatic migrations. The database uses utf8mb4 character set "
        "to fully support Arabic text and emoji characters."
    )
    add_table(doc,
        ["Property", "Value"],
        [
            ["Database Engine", "MySQL 8.0"],
            ["Character Set", "utf8mb4"],
            ["Collation", "utf8mb4_unicode_ci"],
            ["ORM", "Sequelize 6"],
            ["Connection Pool", "min: 5, max: 20"],
            ["Timezone", "+03:00 (Syria)"],
            ["Total Tables", "14 entity tables + 3 junction tables"],
        ]
    )

    # 2. ERD
    add_heading_styled(doc, "2. Entity Relationship Diagram (ERD)", 1)
    doc.add_paragraph(
        "The database consists of 17 tables organized into the following domains:"
    )
    add_table(doc,
        ["Domain", "Tables", "Purpose"],
        [
            ["Users & Auth", "users", "User accounts, authentication, roles"],
            ["Catalog", "categories, destinations, trips, trip_images, trip_programs", "Tourism product catalog"],
            ["Hotels & Transport", "hotels, transports", "Accommodation and transportation options"],
            ["Packages", "packages, package_trips, package_hotels, package_transports", "Bundled tourism offerings"],
            ["Bookings", "bookings", "Customer reservations"],
            ["Payments", "payments", "SamaPay transaction records"],
            ["Engagement", "reviews, favorites, notifications", "Customer interaction and communication"],
            ["Admin", "audit_logs, articles", "System administration and content"],
        ]
    )

    add_heading_styled(doc, "2.1 ERD Relationships Summary", 2)
    relationships = [
        "User (1) → (N) Booking: A user can have many bookings",
        "User (1) → (N) Review: A user can write many reviews",
        "User (1) → (N) Favorite: A user can have many favorites",
        "User (1) → (N) Notification: A user receives many notifications",
        "User (1) → (N) AuditLog: Admin actions are logged per user",
        "Category (1) → (N) Trip: A category contains many trips",
        "Destination (1) → (N) Trip: A destination has many trips",
        "Destination (1) → (N) Hotel: A destination has many hotels",
        "Trip (1) → (N) TripImage: A trip has many images",
        "Trip (1) → (N) TripProgram: A trip has a daily program",
        "Package (N) ↔ (N) Trip: Many-to-many via package_trips",
        "Package (N) ↔ (N) Hotel: Many-to-many via package_hotels",
        "Package (N) ↔ (N) Transport: Many-to-many via package_transports",
        "Booking (1) → (N) Payment: A booking can have multiple payment attempts",
        "Booking (1) → (1) Review: A booking can have one review",
    ]
    for r in relationships:
        doc.add_paragraph(r, style='List Bullet')

    doc.add_page_break()

    # 3. Table Schemas
    add_heading_styled(doc, "3. Table Schemas", 1)

    # Users table
    add_heading_styled(doc, "3.1 users", 2)
    doc.add_paragraph("Stores all system users including customers, employees, and administrators.")
    add_table(doc,
        ["Column", "Type", "Nullable", "Default", "Description"],
        [
            ["id", "INT UNSIGNED", "No", "AUTO_INCREMENT", "Primary key"],
            ["first_name", "VARCHAR(100)", "No", "-", "User's first name"],
            ["last_name", "VARCHAR(100)", "No", "-", "User's last name"],
            ["email", "VARCHAR(255)", "No", "-", "Unique email address"],
            ["password", "VARCHAR(255)", "Yes", "-", "Bcrypt hashed password (null for OAuth)"],
            ["phone", "VARCHAR(20)", "Yes", "-", "Phone number"],
            ["avatar", "VARCHAR(500)", "Yes", "-", "Avatar image URL"],
            ["role", "ENUM", "No", "'customer'", "customer | employee | admin"],
            ["oauth_provider", "ENUM", "No", "'local'", "local | google | facebook"],
            ["oauth_id", "VARCHAR(255)", "Yes", "-", "OAuth provider user ID"],
            ["is_active", "BOOLEAN", "No", "true", "Account active status"],
            ["is_verified", "BOOLEAN", "No", "false", "Email verification status"],
            ["preferred_language", "ENUM", "No", "'ar'", "ar | en"],
            ["failed_login_attempts", "INT", "No", "0", "Failed login counter"],
            ["locked_until", "DATETIME", "Yes", "-", "Account lock expiry time"],
            ["last_login", "DATETIME", "Yes", "-", "Last successful login"],
            ["refresh_token", "VARCHAR(500)", "Yes", "-", "JWT refresh token"],
            ["created_at", "DATETIME", "No", "NOW", "Record creation time"],
            ["updated_at", "DATETIME", "No", "NOW", "Record update time"],
        ]
    )

    # Trips table
    add_heading_styled(doc, "3.2 trips", 2)
    doc.add_paragraph("Core table for tourism trips/tours with full bilingual content.")
    add_table(doc,
        ["Column", "Type", "Nullable", "Default", "Description"],
        [
            ["id", "INT UNSIGNED", "No", "AUTO_INCREMENT", "Primary key"],
            ["title_ar", "VARCHAR(300)", "No", "-", "Arabic title"],
            ["title_en", "VARCHAR(300)", "No", "-", "English title"],
            ["slug", "VARCHAR(350)", "No", "-", "URL-friendly unique slug"],
            ["description_ar", "LONGTEXT", "Yes", "-", "Full Arabic description"],
            ["description_en", "LONGTEXT", "Yes", "-", "Full English description"],
            ["short_description_ar", "VARCHAR(500)", "Yes", "-", "Short Arabic excerpt"],
            ["short_description_en", "VARCHAR(500)", "Yes", "-", "Short English excerpt"],
            ["category_id", "INT UNSIGNED", "Yes", "-", "FK → categories.id"],
            ["destination_id", "INT UNSIGNED", "Yes", "-", "FK → destinations.id"],
            ["price", "DECIMAL(12,2)", "No", "-", "Base price per person"],
            ["currency", "ENUM", "No", "'SYP'", "SYP | USD"],
            ["discount_price", "DECIMAL(12,2)", "Yes", "-", "Discounted price if applicable"],
            ["duration_days", "INT", "No", "1", "Trip duration in days"],
            ["max_participants", "INT", "No", "20", "Maximum capacity"],
            ["current_participants", "INT", "No", "0", "Currently booked count"],
            ["start_date", "DATE", "Yes", "-", "Trip start date"],
            ["end_date", "DATE", "Yes", "-", "Trip end date"],
            ["departure_location_ar/en", "VARCHAR(300)", "Yes", "-", "Meeting point"],
            ["included_services_ar/en", "TEXT", "Yes", "-", "What's included"],
            ["excluded_services_ar/en", "TEXT", "Yes", "-", "What's not included"],
            ["cancellation_policy_ar/en", "TEXT", "Yes", "-", "Cancellation terms"],
            ["status", "ENUM", "No", "'draft'", "draft | published | cancelled | completed"],
            ["is_featured", "BOOLEAN", "No", "false", "Show on homepage"],
            ["average_rating", "DECIMAL(3,2)", "No", "0", "Calculated average rating"],
            ["total_reviews", "INT", "No", "0", "Number of approved reviews"],
            ["total_bookings", "INT", "No", "0", "Booking counter"],
            ["version", "INT", "No", "0", "Optimistic locking version"],
            ["created_by", "INT UNSIGNED", "Yes", "-", "FK → users.id (creator)"],
        ]
    )

    # Bookings table
    add_heading_styled(doc, "3.3 bookings", 2)
    doc.add_paragraph("Stores customer reservations for trips or packages.")
    add_table(doc,
        ["Column", "Type", "Nullable", "Default", "Description"],
        [
            ["id", "INT UNSIGNED", "No", "AUTO_INCREMENT", "Primary key"],
            ["booking_ref", "VARCHAR(20)", "No", "-", "Unique booking reference (e.g. BK...)"],
            ["user_id", "INT UNSIGNED", "No", "-", "FK → users.id (customer)"],
            ["bookable_type", "ENUM", "No", "-", "trip | package"],
            ["bookable_id", "INT UNSIGNED", "No", "-", "ID of the trip or package"],
            ["participants", "INT", "No", "1", "Number of participants"],
            ["unit_price", "DECIMAL(12,2)", "No", "-", "Price per person at booking time"],
            ["total_price", "DECIMAL(12,2)", "No", "-", "participants × unit_price"],
            ["currency", "ENUM", "No", "'SYP'", "SYP | USD"],
            ["status", "ENUM", "No", "'pending'", "pending | confirmed | cancelled | completed | refunded"],
            ["payment_status", "ENUM", "No", "'unpaid'", "unpaid | pending | paid | failed | refunded"],
            ["cancellation_reason", "TEXT", "Yes", "-", "Reason for cancellation"],
            ["cancelled_at", "DATETIME", "Yes", "-", "When cancelled"],
            ["cancelled_by", "INT UNSIGNED", "Yes", "-", "Who cancelled"],
            ["confirmed_at", "DATETIME", "Yes", "-", "When confirmed"],
            ["notes", "TEXT", "Yes", "-", "Customer notes"],
            ["passenger_details", "JSON", "Yes", "-", "Array of {name, phone, id_number}"],
            ["version", "INT", "No", "0", "Optimistic locking version"],
        ]
    )

    # Payments table
    add_heading_styled(doc, "3.4 payments", 2)
    doc.add_paragraph("Records all payment transactions including SamaPay integration data.")
    add_table(doc,
        ["Column", "Type", "Nullable", "Default", "Description"],
        [
            ["id", "INT UNSIGNED", "No", "AUTO_INCREMENT", "Primary key"],
            ["booking_id", "INT UNSIGNED", "No", "-", "FK → bookings.id"],
            ["user_id", "INT UNSIGNED", "No", "-", "FK → users.id"],
            ["transaction_ref", "VARCHAR(20)", "No", "-", "Unique transaction reference (sent to SamaPay)"],
            ["idempotency_key", "VARCHAR(64)", "No", "-", "UUID to prevent duplicate processing"],
            ["amount", "DECIMAL(12,2)", "No", "-", "Payment amount"],
            ["currency", "ENUM", "No", "'SYP'", "SYP | USD"],
            ["payment_method", "ENUM", "No", "'samapay'", "samapay | cash | bank_transfer"],
            ["status", "ENUM", "No", "'initiated'", "initiated | pending | success | failed | refunded | timeout"],
            ["samapay_transaction_id", "VARCHAR(50)", "Yes", "-", "SamaPay's transaction ID from callback"],
            ["samapay_status", "VARCHAR(10)", "Yes", "-", "S (success) or F (failure) from callback"],
            ["callback_received_at", "DATETIME", "Yes", "-", "When callback was received"],
            ["callback_ip", "VARCHAR(50)", "Yes", "-", "IP address of callback sender"],
            ["callback_raw", "JSON", "Yes", "-", "Full raw callback payload (immutable)"],
            ["refund_amount", "DECIMAL(12,2)", "Yes", "-", "Refunded amount"],
            ["refund_reason", "TEXT", "Yes", "-", "Reason for refund"],
            ["refunded_at", "DATETIME", "Yes", "-", "When refund was processed"],
            ["refunded_by", "INT UNSIGNED", "Yes", "-", "Admin who processed refund"],
            ["error_message", "TEXT", "Yes", "-", "Error details for failed payments"],
            ["metadata", "JSON", "Yes", "-", "Additional payment metadata"],
        ]
    )

    doc.add_page_break()

    # Remaining tables (shorter descriptions)
    add_heading_styled(doc, "3.5 Other Tables", 2)

    tables_summary = [
        ("categories", "Trip categorization (cultural, adventure, beach, etc.)", "id, name_ar, name_en, description_ar/en, icon, is_active, sort_order"),
        ("destinations", "Travel destinations with country info", "id, name_ar, name_en, country_ar/en, country_code, image, is_active"),
        ("trip_images", "Photo gallery for trips", "id, trip_id (FK), image_url, alt_text_ar/en, is_primary, sort_order"),
        ("trip_programs", "Daily itinerary for trips", "id, trip_id (FK), day_number, title_ar/en, description_ar/en, meals_included (JSON)"),
        ("hotels", "Hotel listings with availability", "id, name_ar/en, description_ar/en, destination_id (FK), address, stars, price_per_night, amenities (JSON), rooms"),
        ("transports", "Transport vehicles", "id, type (bus/car/airplane/...), name_ar/en, capacity, price_per_trip, company_name"),
        ("packages", "Bundled tourism packages", "Similar to trips + links to trips/hotels/transports via junction tables"),
        ("package_trips", "Junction: Package ↔ Trip", "id, package_id (FK), trip_id (FK), sort_order"),
        ("package_hotels", "Junction: Package ↔ Hotel", "id, package_id (FK), hotel_id (FK), nights, check_in/out dates"),
        ("package_transports", "Junction: Package ↔ Transport", "id, package_id (FK), transport_id (FK), route_ar/en"),
        ("reviews", "Customer ratings & reviews", "id, user_id (FK), reviewable_type/id, booking_id, rating (1-5), comment, status, admin_reply"),
        ("favorites", "Customer wishlist", "id, user_id (FK), favorable_type/id — unique constraint per user+item"),
        ("notifications", "User notifications (WebSocket + DB)", "id, user_id (FK), type, title_ar/en, message_ar/en, data (JSON), is_read"),
        ("audit_logs", "Immutable admin action log", "id, user_id, action, entity, entity_id, old/new_values (JSON), ip_address, user_agent"),
        ("articles", "Blog/content articles", "id, title_ar/en, slug, content_ar/en, excerpt_ar/en, image, status, published_at, views"),
    ]

    for name, desc, cols in tables_summary:
        p = doc.add_paragraph()
        run = p.add_run(f"{name}: ")
        run.bold = True
        run.font.size = Pt(11)
        p.add_run(desc)
        p2 = doc.add_paragraph(f"Columns: {cols}")
        p2.paragraph_format.left_indent = Cm(1)
        p2.runs[0].font.size = Pt(9)
        p2.runs[0].font.color.rgb = RGBColor(100, 100, 100)

    doc.add_page_break()

    # 5. Indexing Strategy
    add_heading_styled(doc, "5. Indexing Strategy", 1)
    doc.add_paragraph(
        "Indexes are carefully placed on frequently queried column combinations "
        "to optimize read performance without over-indexing write-heavy tables."
    )
    add_table(doc,
        ["Table", "Index", "Type", "Purpose"],
        [
            ["trips", "(status, start_date)", "Composite", "Filter published trips by date"],
            ["trips", "(destination_id)", "Single", "Filter by destination"],
            ["trips", "(category_id)", "Single", "Filter by category"],
            ["trips", "(is_featured)", "Single", "Featured trips query"],
            ["trips", "(price)", "Single", "Price range filtering"],
            ["bookings", "(user_id, status)", "Composite", "Customer booking history"],
            ["bookings", "(bookable_type, bookable_id)", "Composite", "Bookings per trip/package"],
            ["bookings", "(status, created_at)", "Composite", "Admin booking filters"],
            ["payments", "(transaction_ref)", "Unique", "SamaPay callback lookup"],
            ["payments", "(idempotency_key)", "Unique", "Duplicate payment prevention"],
            ["payments", "(booking_id)", "Single", "Payments per booking"],
            ["reviews", "(reviewable_type, reviewable_id)", "Composite", "Reviews per item"],
            ["favorites", "(user_id, favorable_type, favorable_id)", "Unique composite", "Prevent duplicate favorites"],
            ["notifications", "(user_id, is_read)", "Composite", "Unread notification count"],
            ["audit_logs", "(entity, entity_id)", "Composite", "Audit trail per entity"],
            ["audit_logs", "(user_id)", "Single", "Audit trail per user"],
            ["audit_logs", "(created_at)", "Single", "Time-based audit queries"],
        ]
    )

    # 6. Data Integrity
    add_heading_styled(doc, "6. Data Integrity & Constraints", 1)
    add_table(doc,
        ["Mechanism", "Where Used", "Purpose"],
        [
            ["Foreign Keys", "All relationship columns", "Referential integrity between tables"],
            ["Unique Constraints", "email, slug, transaction_ref, idempotency_key", "Prevent duplicates"],
            ["ENUM Types", "status, role, currency, type columns", "Restrict to valid values"],
            ["NOT NULL", "Required fields", "Ensure data completeness"],
            ["DEFAULT Values", "status, role, counters, booleans", "Sensible defaults"],
            ["Optimistic Locking", "trips, packages, bookings (version field)", "Prevent concurrent update conflicts"],
            ["Transactions", "Booking creation, payment processing", "ACID compliance for multi-table operations"],
            ["JSON Validation", "passenger_details, amenities, meals", "Structured flexible data within RDBMS"],
        ]
    )

    doc.save(os.path.join(DOCS_DIR, '02_Database_Design.docx'))
    print("Created: 02_Database_Design.docx")


# ============================================================
# DOCUMENT 3: API Documentation
# ============================================================
def create_doc3():
    doc = Document()
    style_doc(doc, "API Documentation")
    add_title_page(doc, "API Documentation\n& Endpoint Reference")

    add_heading_styled(doc, "Table of Contents", 1)
    toc = [
        "1. API Overview",
        "2. Authentication Endpoints",
        "3. Trip Endpoints",
        "4. Package Endpoints",
        "5. Hotel Endpoints",
        "6. Transport Endpoints",
        "7. Booking Endpoints",
        "8. Payment Endpoints (SamaPay)",
        "9. Review Endpoints",
        "10. Favorite Endpoints",
        "11. Notification Endpoints",
        "12. Category & Destination Endpoints",
        "13. Article Endpoints",
        "14. Admin Endpoints",
        "15. Error Response Format",
    ]
    for item in toc:
        doc.add_paragraph(item, style='List Number')
    doc.add_page_break()

    # 1. API Overview
    add_heading_styled(doc, "1. API Overview", 1)
    doc.add_paragraph("Base URL: http://localhost:5000/api")
    doc.add_paragraph("All responses follow this format:")
    add_code_block(doc, """{
  "success": true,
  "message": "Operation description",
  "data": { ... },
  "pagination": {
    "total": 100,
    "page": 1,
    "limit": 10,
    "totalPages": 10,
    "hasNext": true,
    "hasPrev": false
  }
}""")

    add_heading_styled(doc, "1.1 Authentication", 2)
    doc.add_paragraph("Protected endpoints require a Bearer token in the Authorization header:")
    add_code_block(doc, 'Authorization: Bearer <access_token>')

    add_heading_styled(doc, "1.2 Role-Based Access", 2)
    add_table(doc,
        ["Role", "Access Level"],
        [
            ["Public", "Browse trips, packages, articles, reviews (read-only)"],
            ["Customer", "Public + booking, payment, favorites, notifications, profile"],
            ["Employee", "Customer + CRUD trips/packages/hotels/transport, manage bookings/reviews"],
            ["Admin", "Employee + user management, audit logs, reports, CRM, refunds, delete ops"],
        ]
    )

    doc.add_page_break()

    # 2. Auth Endpoints
    add_heading_styled(doc, "2. Authentication Endpoints", 1)
    doc.add_paragraph("Base path: /api/auth")

    endpoints = [
        ("POST", "/auth/register", "Public", "Register a new customer account",
         '{"first_name": "Ahmad", "last_name": "Ali", "email": "ahmad@email.com", "password": "Pass@1234", "phone": "+963912345678", "preferred_language": "ar"}',
         'Returns: user object + access_token + refresh_token'),
        ("POST", "/auth/login", "Public", "Login with email and password",
         '{"email": "admin@tourism.sy", "password": "Admin@123456"}',
         'Returns: user object + access_token + refresh_token. Account locked after 5 failed attempts.'),
        ("POST", "/auth/refresh-token", "Public", "Get new access token using refresh token",
         '{"refresh_token": "eyJ..."}',
         'Returns: new access_token + new refresh_token (rotation)'),
        ("POST", "/auth/logout", "Authenticated", "Invalidate refresh token",
         'No body required', 'Clears refresh token from database'),
        ("GET", "/auth/profile", "Authenticated", "Get current user profile",
         'No body', 'Returns: user object (password excluded)'),
        ("PUT", "/auth/profile", "Authenticated", "Update profile information",
         '{"first_name": "New Name", "phone": "+963999888777"}',
         'Updatable: first_name, last_name, phone, preferred_language'),
        ("PUT", "/auth/profile/avatar", "Authenticated", "Upload profile avatar",
         'Form-data: avatar (file, max 2MB, jpg/png/gif/webp)',
         'Returns: updated user with avatar URL'),
        ("PUT", "/auth/change-password", "Authenticated", "Change password",
         '{"current_password": "OldPass", "new_password": "NewPass@123"}',
         'Verifies current password before changing'),
    ]

    for method, path, auth, desc, body, notes in endpoints:
        p = doc.add_paragraph()
        run = p.add_run(f"{method} {path}")
        run.bold = True
        run.font.color.rgb = RGBColor(0, 100, 0) if method == "GET" else RGBColor(0, 0, 150) if method == "POST" else RGBColor(150, 100, 0)
        doc.add_paragraph(f"Auth: {auth} | {desc}")
        if body != 'No body' and body != 'No body required':
            add_code_block(doc, body)
        p_note = doc.add_paragraph(f"Notes: {notes}")
        p_note.runs[0].font.size = Pt(9)
        p_note.runs[0].font.color.rgb = RGBColor(100, 100, 100)
        doc.add_paragraph("")

    doc.add_page_break()

    # 3. Trip Endpoints
    add_heading_styled(doc, "3. Trip Endpoints", 1)
    doc.add_paragraph("Base path: /api/trips")

    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["GET", "/trips", "Public", "List all trips with search, filters, pagination, sorting"],
            ["GET", "/trips/featured", "Public", "Get featured trips (limit parameter)"],
            ["GET", "/trips/:id", "Public", "Get trip by ID (includes images, programs, category, destination)"],
            ["GET", "/trips/slug/:slug", "Public", "Get trip by URL slug"],
            ["POST", "/trips", "Admin/Employee", "Create new trip with optional daily programs"],
            ["PUT", "/trips/:id", "Admin/Employee", "Update trip details and programs"],
            ["DELETE", "/trips/:id", "Admin only", "Delete a trip"],
            ["POST", "/trips/:id/images", "Admin/Employee", "Upload images (multi-file, max 10)"],
            ["DELETE", "/trips/:id/images/:imageId", "Admin/Employee", "Delete a trip image"],
        ]
    )

    add_heading_styled(doc, "3.1 Query Parameters for GET /trips", 2)
    add_table(doc,
        ["Parameter", "Type", "Description"],
        [
            ["page", "integer", "Page number (default: 1)"],
            ["limit", "integer", "Items per page (default: 10, max: 100)"],
            ["search", "string", "Search in title and description (AR & EN)"],
            ["category_id", "integer", "Filter by category"],
            ["destination_id", "integer", "Filter by destination"],
            ["min_price", "number", "Minimum price filter"],
            ["max_price", "number", "Maximum price filter"],
            ["duration_min", "integer", "Minimum duration in days"],
            ["duration_max", "integer", "Maximum duration in days"],
            ["start_date", "date", "Trip starts on or after this date"],
            ["end_date", "date", "Trip ends on or before this date"],
            ["status", "string", "draft | published | cancelled | completed"],
            ["is_featured", "boolean", "Filter featured trips only"],
            ["rating_min", "number", "Minimum average rating (0-5)"],
            ["sort_by", "string", "price | created_at | start_date | average_rating | total_bookings"],
            ["sort_order", "string", "ASC | DESC (default: DESC)"],
        ]
    )

    doc.add_page_break()

    # 4-6. Package, Hotel, Transport
    add_heading_styled(doc, "4. Package Endpoints", 1)
    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["GET", "/packages", "Public", "List all packages (includes linked trips, hotels, transports)"],
            ["GET", "/packages/:id", "Public", "Get package details with all linked items"],
            ["POST", "/packages", "Admin/Employee", "Create package with trip_ids, hotel_ids, transport_ids"],
            ["PUT", "/packages/:id", "Admin/Employee", "Update package and re-link items"],
            ["DELETE", "/packages/:id", "Admin only", "Delete a package"],
        ]
    )
    doc.add_paragraph("Package creation body includes trip_ids (array), hotel_ids (array of {hotel_id, nights, check_in_date, check_out_date}), and transport_ids (array of {transport_id, route_ar, route_en}).")

    add_heading_styled(doc, "5. Hotel Endpoints", 1)
    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["GET", "/hotels", "Public", "List hotels (filter: destination_id, stars, search)"],
            ["GET", "/hotels/:id", "Public", "Get hotel details with destination info"],
            ["POST", "/hotels", "Admin/Employee", "Create hotel with amenities (JSON array)"],
            ["PUT", "/hotels/:id", "Admin/Employee", "Update hotel information"],
            ["DELETE", "/hotels/:id", "Admin only", "Delete a hotel"],
        ]
    )

    add_heading_styled(doc, "6. Transport Endpoints", 1)
    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["GET", "/transports", "Public", "List transports (filter: type, search)"],
            ["GET", "/transports/:id", "Public", "Get transport details"],
            ["POST", "/transports", "Admin/Employee", "Create transport (bus/minibus/car/airplane/boat/train)"],
            ["PUT", "/transports/:id", "Admin/Employee", "Update transport info"],
            ["DELETE", "/transports/:id", "Admin only", "Delete a transport"],
        ]
    )

    doc.add_page_break()

    # 7. Booking Endpoints
    add_heading_styled(doc, "7. Booking Endpoints", 1)
    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["POST", "/bookings", "Customer", "Create booking (checks availability, reserves spots with optimistic locking)"],
            ["GET", "/bookings/my", "Customer", "Get my bookings (with filters & pagination)"],
            ["GET", "/bookings/:id", "Customer/Admin", "Get booking details (customer sees only own, admin sees all)"],
            ["GET", "/bookings", "Admin/Employee", "List all bookings with filters"],
            ["PATCH", "/bookings/:id/status", "Admin/Employee", "Update booking status (confirm/cancel/complete)"],
        ]
    )

    add_heading_styled(doc, "7.1 Booking Lifecycle", 2)
    doc.add_paragraph("pending → confirmed → completed (happy path)")
    doc.add_paragraph("pending → cancelled (with reason, spots released)")
    doc.add_paragraph("confirmed → cancelled → refunded (with SamaPay refund)")

    add_heading_styled(doc, "7.2 Create Booking Request", 2)
    add_code_block(doc, """{
  "bookable_type": "trip",     // or "package"
  "bookable_id": 1,
  "participants": 2,
  "notes": "Special request notes",
  "passenger_details": [
    {"name": "Ahmad Ali", "phone": "+963912345678", "id_number": "12345678"},
    {"name": "Sara Ali", "phone": "+963912345679", "id_number": "12345679"}
  ]
}""")

    doc.add_page_break()

    # 8. Payment Endpoints
    add_heading_styled(doc, "8. Payment Endpoints (SamaPay)", 1)
    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["POST", "/payments/initiate/:bookingId", "Customer", "Initiate SamaPay payment — returns form data for Merchant Kit redirect"],
            ["POST", "/payments/samapay/callback", "None (IP verified)", "SamaPay async callback with payment result"],
            ["GET", "/payments/status/:transactionRef", "Customer", "Check payment status by transaction reference"],
            ["GET", "/payments", "Admin/Employee", "List all payments with filters"],
            ["POST", "/payments/:id/refund", "Admin only", "Process a refund for a successful payment"],
        ]
    )

    add_heading_styled(doc, "8.1 Payment Initiation Response", 2)
    add_code_block(doc, """{
  "success": true,
  "data": {
    "payment_id": 1,
    "transaction_ref": "TXNMO19KZI84",
    "merchant_kit_url": "https://pay.samapay.sy/merchantkit",
    "form_data": {
      "pspId": "PSP_001",
      "mpiId": "mpi-test",
      "cardAcceptor": "ISCMerchant",
      "mcc": "9999",
      "merchantKitId": "BX023350",
      "authenticationToken": "09262838-2885-...",
      "transactionReference": "TXNMO19KZI84",
      "transactionAmount": "300000.00",
      "currency": "SYP",
      "language": "ar",
      "callBackUrl": "https://yourdomain.com/api/payments/samapay/callback",
      "redirectBackUrl": "https://yourdomain.com/payment/result?ref=TXNMO19KZI84"
    }
  }
}""")
    doc.add_paragraph("The frontend must build an HTML form and POST the form_data to merchant_kit_url to redirect the user to SamaPay's hosted payment page.")

    doc.add_page_break()

    # 9-11. Reviews, Favorites, Notifications
    add_heading_styled(doc, "9. Review Endpoints", 1)
    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["POST", "/reviews", "Customer", "Submit a review (one per user per item)"],
            ["GET", "/reviews/:type/:entityId", "Public", "Get approved reviews for a trip/package"],
            ["GET", "/reviews", "Admin/Employee", "List all reviews (filter by status, type)"],
            ["PATCH", "/reviews/:id/status", "Admin/Employee", "Approve or reject review + optional admin reply"],
            ["DELETE", "/reviews/:id", "Admin only", "Delete a review"],
        ]
    )

    add_heading_styled(doc, "10. Favorite Endpoints", 1)
    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["POST", "/favorites/toggle", "Customer", "Add or remove from favorites (toggle)"],
            ["GET", "/favorites/my", "Customer", "Get my favorites list with item details"],
            ["GET", "/favorites/check/:type/:id", "Customer", "Check if item is in favorites"],
        ]
    )

    add_heading_styled(doc, "11. Notification Endpoints", 1)
    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["GET", "/notifications", "Authenticated", "Get my notifications (paginated)"],
            ["GET", "/notifications/unread-count", "Authenticated", "Get unread notification count"],
            ["PATCH", "/notifications/:id/read", "Authenticated", "Mark a notification as read"],
            ["PATCH", "/notifications/read-all", "Authenticated", "Mark all notifications as read"],
        ]
    )
    doc.add_paragraph("Notifications are also delivered in real-time via WebSocket (Socket.io). Connect with your JWT token to receive live updates.")

    doc.add_page_break()

    # 12-14. Categories, Destinations, Articles, Admin
    add_heading_styled(doc, "12. Category & Destination Endpoints", 1)
    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["GET", "/categories", "Public", "List all categories"],
            ["GET/POST/PUT/DELETE", "/categories/:id", "Admin (write)", "Full CRUD for categories"],
            ["GET", "/destinations", "Public", "List all destinations"],
            ["GET/POST/PUT/DELETE", "/destinations/:id", "Admin (write)", "Full CRUD for destinations"],
        ]
    )

    add_heading_styled(doc, "13. Article Endpoints", 1)
    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["GET", "/articles", "Public", "List published articles (admin sees all)"],
            ["GET", "/articles/slug/:slug", "Public", "Get article by slug (increments views)"],
            ["GET", "/articles/:id", "Public", "Get article by ID"],
            ["POST", "/articles", "Admin/Employee", "Create article (with slug auto-generation)"],
            ["PUT", "/articles/:id", "Admin/Employee", "Update article"],
            ["DELETE", "/articles/:id", "Admin only", "Delete article"],
        ]
    )

    add_heading_styled(doc, "14. Admin Endpoints", 1)
    doc.add_paragraph("Base path: /api/admin — All require admin or employee role")
    add_table(doc,
        ["Method", "Path", "Auth", "Description"],
        [
            ["GET", "/admin/dashboard", "Admin/Employee", "Dashboard stats: KPIs, monthly revenue, recent bookings, top trips"],
            ["GET", "/admin/users", "Admin/Employee", "List users (filter: role, is_active, search)"],
            ["GET", "/admin/users/:id", "Admin/Employee", "User details with booking stats"],
            ["PUT", "/admin/users/:id", "Admin only", "Update user (role, status)"],
            ["PATCH", "/admin/users/:id/toggle-status", "Admin only", "Activate/deactivate user"],
            ["GET", "/admin/audit-logs", "Admin only", "Immutable audit logs (filter: user, action, entity, date)"],
            ["GET", "/admin/reports/revenue", "Admin/Employee", "Revenue report (group by day/week/month)"],
            ["GET", "/admin/reports/bookings", "Admin/Employee", "Booking statistics by status and type"],
            ["GET", "/admin/crm/customers/:id", "Admin/Employee", "CRM: customer profile, bookings, reviews, lifetime value"],
        ]
    )

    doc.add_page_break()

    # 15. Error Format
    add_heading_styled(doc, "15. Error Response Format", 1)
    add_code_block(doc, """{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {"field": "email", "message": "\"email\" must be a valid email"},
    {"field": "password", "message": "\"password\" length must be at least 8"}
  ]
}""")

    add_heading_styled(doc, "15.1 HTTP Status Codes", 2)
    add_table(doc,
        ["Code", "Meaning", "When Used"],
        [
            ["200", "OK", "Successful GET, PUT, PATCH, DELETE"],
            ["201", "Created", "Successful POST (resource created)"],
            ["400", "Bad Request", "Validation errors, invalid input"],
            ["401", "Unauthorized", "Missing or invalid JWT token"],
            ["403", "Forbidden", "Insufficient role permissions, locked account"],
            ["404", "Not Found", "Resource doesn't exist"],
            ["409", "Conflict", "Duplicate email, already reviewed, etc."],
            ["429", "Too Many Requests", "Rate limit exceeded"],
            ["500", "Internal Server Error", "Unexpected server error"],
        ]
    )

    doc.save(os.path.join(DOCS_DIR, '03_API_Documentation.docx'))
    print("Created: 03_API_Documentation.docx")


# ============================================================
# DOCUMENT 4: Authentication & Security
# ============================================================
def create_doc4():
    doc = Document()
    style_doc(doc, "Authentication & Security")
    add_title_page(doc, "Authentication\n& Security Guide")

    add_heading_styled(doc, "Table of Contents", 1)
    toc = ["1. Authentication System", "2. JWT Token Management", "3. Role-Based Access Control (RBAC)",
           "4. Brute Force Protection", "5. Input Validation", "6. Rate Limiting",
           "7. Security Headers", "8. Audit Logging", "9. Data Protection"]
    for item in toc:
        doc.add_paragraph(item, style='List Number')
    doc.add_page_break()

    # 1
    add_heading_styled(doc, "1. Authentication System", 1)
    doc.add_paragraph(
        "The system uses JWT (JSON Web Tokens) for stateless authentication. "
        "Users authenticate with email/password and receive an access token and a refresh token."
    )

    add_heading_styled(doc, "1.1 Authentication Flow", 2)
    steps = [
        "User sends POST /api/auth/login with email and password",
        "Server verifies credentials against bcrypt-hashed password in database",
        "If valid, server generates access token (15min) and refresh token (7 days)",
        "Refresh token is stored in the database (one per user)",
        "Client stores tokens and sends access token in Authorization header",
        "When access token expires, client calls POST /api/auth/refresh-token",
        "Server validates refresh token, issues new pair (token rotation)",
        "On logout, refresh token is cleared from database",
    ]
    for i, s in enumerate(steps, 1):
        doc.add_paragraph(f"{i}. {s}")

    add_heading_styled(doc, "1.2 Password Security", 2)
    add_table(doc,
        ["Aspect", "Implementation"],
        [
            ["Hashing Algorithm", "Bcrypt with 12 salt rounds"],
            ["Minimum Length", "8 characters"],
            ["Maximum Length", "128 characters"],
            ["Storage", "Only hashed password stored, never plaintext"],
            ["Comparison", "Constant-time comparison via bcrypt.compare()"],
            ["API Exclusion", "Password field excluded from all API responses via toJSON()"],
        ]
    )

    # 2
    add_heading_styled(doc, "2. JWT Token Management", 1)
    add_heading_styled(doc, "2.1 Token Structure", 2)
    add_table(doc,
        ["Token Type", "Payload", "Expiry", "Secret"],
        [
            ["Access Token", "{id, email, role}", "15 minutes (JWT_EXPIRES_IN)", "JWT_SECRET"],
            ["Refresh Token", "{id}", "7 days (JWT_REFRESH_EXPIRES_IN)", "JWT_REFRESH_SECRET"],
        ]
    )

    add_heading_styled(doc, "2.2 Token Rotation", 2)
    doc.add_paragraph(
        "When a refresh token is used, both access and refresh tokens are regenerated. "
        "The old refresh token is invalidated immediately by updating the database. "
        "This prevents token reuse attacks — if an attacker steals a refresh token "
        "and the legitimate user refreshes first, the attacker's token becomes invalid."
    )

    add_heading_styled(doc, "2.3 Implementation (middleware/auth.js)", 2)
    add_code_block(doc, """const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Access token required');
  }
  const token = authHeader.split(' ')[1];
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findByPk(decoded.id);
  if (!user || !user.is_active) throw ApiError.forbidden();
  if (user.locked_until && new Date(user.locked_until) > new Date())
    throw ApiError.forbidden('Account is temporarily locked');
  req.user = user;
  next();
};""")

    # 3
    add_heading_styled(doc, "3. Role-Based Access Control (RBAC)", 1)
    add_table(doc,
        ["Permission", "Customer", "Employee", "Admin"],
        [
            ["Browse trips/packages/articles", "Yes", "Yes", "Yes"],
            ["Create bookings", "Yes", "Yes", "Yes"],
            ["Manage own profile/favorites", "Yes", "Yes", "Yes"],
            ["Write reviews", "Yes", "Yes", "Yes"],
            ["CRUD trips/packages/hotels", "No", "Yes", "Yes"],
            ["Manage bookings (confirm/cancel)", "No", "Yes", "Yes"],
            ["Approve/reject reviews", "No", "Yes", "Yes"],
            ["View reports", "No", "Yes", "Yes"],
            ["User management", "No", "No", "Yes"],
            ["View audit logs", "No", "No", "Yes"],
            ["Process refunds", "No", "No", "Yes"],
            ["Delete operations", "No", "No", "Yes"],
        ]
    )

    add_heading_styled(doc, "3.1 Authorization Middleware", 2)
    add_code_block(doc, """const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role))
      return next(ApiError.forbidden('Insufficient permissions'));
    next();
  };
};

// Usage in routes:
router.delete('/:id', authenticate, authorize('admin'), controller.delete);
router.post('/', authenticate, authorize('admin', 'employee'), controller.create);""")

    # 4
    add_heading_styled(doc, "4. Brute Force Protection", 1)
    add_table(doc,
        ["Parameter", "Value"],
        [
            ["Max failed attempts", "5"],
            ["Lock duration", "30 minutes"],
            ["Counter reset", "On successful login"],
            ["Lock check", "Before password verification"],
        ]
    )
    doc.add_paragraph(
        "After 5 failed login attempts, the account is locked for 30 minutes. "
        "The failed_login_attempts counter resets to 0 and locked_until is set to "
        "current time + 30 minutes. On the next login attempt within the lock period, "
        "the user receives a message indicating how many minutes remain."
    )

    # 5-6
    add_heading_styled(doc, "5. Input Validation", 1)
    doc.add_paragraph(
        "All API inputs are validated using Joi schemas before reaching the controller. "
        "The validate middleware supports body, query, and params validation with "
        "abortEarly: false to return all errors at once, and stripUnknown: true to "
        "remove unexpected fields."
    )
    add_code_block(doc, """// Example: Register validation
const registerSchema = Joi.object({
  first_name: Joi.string().min(2).max(100).required(),
  last_name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(128).required(),
  phone: Joi.string().max(20).allow('', null),
  preferred_language: Joi.string().valid('ar', 'en').default('ar'),
});""")

    add_heading_styled(doc, "6. Rate Limiting", 1)
    add_table(doc,
        ["Endpoint Group", "Window", "Max Requests", "Purpose"],
        [
            ["All /api/* routes", "15 minutes", "100", "General API abuse prevention"],
            ["/api/auth/login", "15 minutes", "20", "Prevent credential stuffing"],
            ["/api/auth/register", "15 minutes", "20", "Prevent mass account creation"],
        ]
    )

    # 7-9
    add_heading_styled(doc, "7. Security Headers (Helmet.js)", 1)
    add_table(doc,
        ["Header", "Purpose"],
        [
            ["Content-Security-Policy", "Prevents XSS by controlling allowed script sources"],
            ["Strict-Transport-Security", "Forces HTTPS connections"],
            ["X-Frame-Options", "Prevents clickjacking attacks"],
            ["X-Content-Type-Options", "Prevents MIME type sniffing"],
            ["X-DNS-Prefetch-Control", "Controls DNS prefetching"],
            ["Referrer-Policy", "Controls referrer header information"],
        ]
    )

    add_heading_styled(doc, "8. Audit Logging", 1)
    doc.add_paragraph(
        "All administrative actions are logged in an immutable audit_logs table. "
        "The audit middleware captures old values before updates and new values after, "
        "along with the user, IP address, user agent, and timestamp."
    )
    add_table(doc,
        ["Field", "Purpose"],
        [
            ["user_id", "Who performed the action"],
            ["action", "What was done (CREATE, UPDATE, DELETE, REFUND, etc.)"],
            ["entity", "Which resource (Trip, Booking, Payment, User, etc.)"],
            ["entity_id", "ID of the affected resource"],
            ["old_values", "JSON snapshot of values before change"],
            ["new_values", "JSON snapshot of values after change"],
            ["ip_address", "Client IP address"],
            ["user_agent", "Client browser/app identifier"],
            ["created_at", "When the action occurred (immutable, no updated_at)"],
        ]
    )

    add_heading_styled(doc, "9. Data Protection", 1)
    items = [
        "Passwords: Bcrypt hashed with 12 rounds, never stored in plaintext",
        "JWT Secrets: Stored in .env environment variables, never in source code",
        "SamaPay Auth Token: Loaded from environment variables at runtime",
        "API Responses: password, refresh_token, failed_login_attempts excluded via toJSON()",
        "SQL Injection: Prevented by Sequelize parameterized queries",
        "File Uploads: Validated by extension and MIME type, stored with UUID filenames",
        "SamaPay Callbacks: IP verification, idempotency keys, immutable raw payload logging",
    ]
    for item in items:
        doc.add_paragraph(item, style='List Bullet')

    doc.save(os.path.join(DOCS_DIR, '04_Authentication_Security.docx'))
    print("Created: 04_Authentication_Security.docx")


# ============================================================
# DOCUMENT 5: SamaPay Payment Integration
# ============================================================
def create_doc5():
    doc = Document()
    style_doc(doc, "SamaPay Payment Integration")
    add_title_page(doc, "SamaPay Payment\nIntegration Guide")

    add_heading_styled(doc, "Table of Contents", 1)
    toc = ["1. Overview", "2. Configuration", "3. Payment Flow",
           "4. Initiation API", "5. Callback Handling", "6. Idempotency & Deduplication",
           "7. Timeout Detection", "8. Refund Processing", "9. Reconciliation",
           "10. Test Scenarios"]
    for item in toc:
        doc.add_paragraph(item, style='List Number')
    doc.add_page_break()

    # 1
    add_heading_styled(doc, "1. Overview", 1)
    doc.add_paragraph(
        "SamaPay is a licensed Syrian electronic payment provider built on the SELECTSystem "
        "eCommerce platform. The integration uses a redirect model where the merchant system (MIS) "
        "builds an HTTP POST form to SamaPay's Merchant Kit — a PCI-compliant hosted payment page. "
        "After the customer completes (or abandons) payment, Merchant Kit sends an asynchronous "
        "callback to our system and optionally redirects the customer's browser back."
    )

    # 2
    add_heading_styled(doc, "2. Configuration", 1)
    doc.add_paragraph("Configuration parameters provided by SamaPay after contract signing:")
    add_table(doc,
        ["Parameter", "Description", "Example Value"],
        [
            ["SAMAPAY_MERCHANT_KIT_URL", "Hosted payment page endpoint", "https://pay.samapay.sy/merchantkit"],
            ["SAMAPAY_PSP_ID", "Payment Service Provider ID", "PSP_001"],
            ["SAMAPAY_MPI_ID", "Authentication service ID", "mpi-test"],
            ["SAMAPAY_CARD_ACCEPTOR", "Merchant identifier in the system", "ISCMerchant"],
            ["SAMAPAY_MCC", "Merchant Category Code (4 digits)", "9999"],
            ["SAMAPAY_MERCHANT_KIT_ID", "Unique link between MIS and Kit", "BX023350"],
            ["SAMAPAY_AUTH_TOKEN", "Rotating auth token (36 chars)", "09262838-2885-..."],
            ["SAMAPAY_CALLBACK_URL", "Our endpoint for async callbacks", "https://domain/api/payments/samapay/callback"],
            ["SAMAPAY_REDIRECT_URL", "Browser redirect after payment", "https://domain/payment/result"],
            ["SAMAPAY_ALLOWED_IPS", "Comma-separated allowed callback IPs", "203.0.113.1,203.0.113.2"],
        ]
    )

    add_heading_styled(doc, "2.1 Security Requirements", 2)
    items = [
        "All MIS ↔ Merchant Kit communications must use TLS 1.2+",
        "Domain name and IP must be registered with SamaPay",
        "Auth token must be stored encrypted (environment variable, never in source code)",
        "Callback endpoint must verify source IP against SamaPay's known range",
        "All payment records must include idempotency keys to prevent double-processing",
        "Webhook payloads must be logged immutably for reconciliation and forensic analysis",
    ]
    for item in items:
        doc.add_paragraph(item, style='List Bullet')

    # 3
    add_heading_styled(doc, "3. Payment Flow", 1)
    doc.add_paragraph("Complete payment flow from booking to confirmation:")
    steps = [
        'Customer creates a booking via POST /api/bookings → status: "pending", payment_status: "unpaid"',
        'Customer initiates payment via POST /api/payments/initiate/:bookingId',
        'Backend creates Payment record with unique transaction_ref and idempotency_key → status: "initiated"',
        "Backend returns form_data containing all SamaPay parameters",
        "Frontend builds an HTML form and POSTs form_data to merchant_kit_url",
        "Customer is redirected to SamaPay's hosted payment page",
        "Customer enters card details and submits on SamaPay's PCI-compliant page",
        "SamaPay processes the payment with the card issuer",
        "SamaPay sends async HTTP POST callback to our callBackUrl with result",
        'Backend receives callback, verifies IP, checks idempotency, updates Payment → status: "success" or "failed"',
        'If success: Booking updated → status: "confirmed", payment_status: "paid"',
        'If failure: Booking updated → payment_status: "failed" (customer can retry)',
        "SamaPay redirects customer's browser to redirectBackUrl",
        "Frontend shows payment result page based on transaction_ref status",
    ]
    for i, s in enumerate(steps, 1):
        doc.add_paragraph(f"{i}. {s}")

    doc.add_page_break()

    # 4
    add_heading_styled(doc, "4. Initiation API", 1)
    add_heading_styled(doc, "4.1 Endpoint", 2)
    doc.add_paragraph("POST /api/payments/initiate/:bookingId")
    doc.add_paragraph("Auth: Customer (Bearer token)")

    add_heading_styled(doc, "4.2 Form Data Fields Sent to SamaPay", 2)
    add_table(doc,
        ["Field", "Source", "Required", "Format"],
        [
            ["pspId", "Config file", "Yes", "Alphanumeric, 8 chars"],
            ["mpiId", "Config file", "Yes", "Alphanumeric, 8 chars"],
            ["cardAcceptor", "Config file", "Yes", "Alphanumeric + symbols, 15 chars"],
            ["mcc", "Config file", "Yes", "Numeric, 4 chars"],
            ["merchantKitId", "Config file", "Yes", "Alphanumeric + symbols, 8 chars"],
            ["authenticationToken", "Config file", "Yes", "Alphanumeric, 36 chars"],
            ["transactionReference", "Generated (MIS)", "Yes", "Alphanumeric, 12 chars"],
            ["transactionAmount", "Calculated (MIS)", "Yes", "Decimal, max 12 chars (e.g. 250000.00)"],
            ["currency", "From booking", "Yes", "ISO 4217 (SYP, USD)"],
            ["language", "User preference", "Yes", "en or ar"],
            ["callBackUrl", "Config", "Yes", "HTTPS URL for async callback"],
            ["redirectBackUrl", "Config", "Optional", "HTTPS URL for browser redirect"],
            ["cardHolderMailAddress", "User profile", "Recommended", "Anti-fraud data"],
            ["cardHolderPhoneNumber", "User profile", "Recommended", "Anti-fraud data"],
            ["cardHolderIPAddress", "Request", "Recommended", "Anti-fraud data"],
            ["countryCode", "Config", "Recommended", "ISO 3166-1 alpha-3 (SYR)"],
        ]
    )

    # 5
    add_heading_styled(doc, "5. Callback Handling", 1)
    doc.add_paragraph("Endpoint: POST /api/payments/samapay/callback (no JWT auth — verified by IP)")

    add_heading_styled(doc, "5.1 Callback Payload from SamaPay", 2)
    add_table(doc,
        ["Field", "Description", "Example"],
        [
            ["idTransaction", "Same as our transactionReference", "TXNMO19KZI84"],
            ["transactionStat", "S = Success, F = Failure", "S"],
        ]
    )

    add_heading_styled(doc, "5.2 Callback Processing Steps", 2)
    steps = [
        "Receive HTTP POST from SamaPay with idTransaction and transactionStat",
        "Log full callback payload with IP address and timestamp",
        "Verify source IP against SAMAPAY_ALLOWED_IPS whitelist",
        "Find Payment record by transaction_ref = idTransaction",
        "Check idempotency: if payment already processed (success/failed), return OK without re-processing",
        "Update Payment: status, samapay_transaction_id, samapay_status, callback_received_at, callback_ip, callback_raw",
        "Update Booking: payment_status and status based on result",
        "Send notification to customer via WebSocket",
        "Return JSON {status: 'OK'} to SamaPay within reasonable timeout",
    ]
    for i, s in enumerate(steps, 1):
        doc.add_paragraph(f"{i}. {s}")

    add_heading_styled(doc, "5.3 Implementation", 2)
    add_code_block(doc, """async handleCallback(callbackData, callbackIp) {
  const { idTransaction, transactionStat } = callbackData;

  // Verify IP
  const allowedIps = process.env.SAMAPAY_ALLOWED_IPS?.split(',');
  if (allowedIps?.length && !allowedIps.includes(callbackIp))
    throw ApiError.forbidden('Unauthorized callback source');

  // Find payment
  const payment = await Payment.findOne({ where: { transaction_ref: idTransaction } });
  if (!payment) throw ApiError.notFound('Payment not found');

  // Idempotency check
  if (payment.status === 'success' || payment.status === 'failed')
    return { status: 'OK', message: 'Already processed' };

  // Process within transaction
  const newStatus = transactionStat === 'S' ? 'success' : 'failed';
  // ... update payment and booking in DB transaction
}""")

    # 6-10
    add_heading_styled(doc, "6. Idempotency & Deduplication", 1)
    doc.add_paragraph(
        "Every payment attempt gets a unique idempotency_key (UUID v4) stored with a UNIQUE "
        "constraint. The transaction_ref also has a UNIQUE constraint. If a duplicate callback "
        "arrives for an already-processed payment, the system returns OK without re-processing. "
        "This prevents double-charging and ensures exactly-once processing semantics."
    )

    add_heading_styled(doc, "7. Timeout Detection", 1)
    doc.add_paragraph(
        "A scheduled job (checkTimeouts) runs periodically to find payments that have been "
        "in 'initiated' status for more than 10 minutes without receiving a callback. These "
        "payments are marked as 'timeout' and the booking payment_status is set to 'failed'. "
        "An alert is sent to the admin for investigation."
    )

    add_heading_styled(doc, "8. Refund Processing", 1)
    doc.add_paragraph("Endpoint: POST /api/payments/:id/refund (Admin only)")
    add_code_block(doc, '{"amount": 250000, "reason": "Customer requested cancellation"}')
    doc.add_paragraph(
        "Refunds update the payment status to 'refunded', record the refund amount, reason, "
        "timestamp, and admin who processed it. The associated booking is also updated to 'refunded' status. "
        "Note: Actual bank refund must be coordinated with SamaPay separately."
    )

    add_heading_styled(doc, "9. Reconciliation", 1)
    doc.add_paragraph(
        "A daily scheduled reconciliation task compares MIS payment records against SamaPay's "
        "settlement reports to identify discrepancies. The callback_raw JSON field stores the "
        "complete callback payload for forensic analysis."
    )

    add_heading_styled(doc, "10. Test Scenarios", 1)
    add_table(doc,
        ["Scenario", "Description", "Expected Result"],
        [
            ["Successful Payment", "Full flow from payment to callback", "Booking confirmed, payment marked success"],
            ["Failed Payment", "Card rejected or insufficient balance", "Payment marked failed, booking stays pending (retry allowed)"],
            ["Timeout", "No callback received within 10 minutes", "Scheduled job marks payment as timeout, admin alerted"],
            ["Duplicate Callback", "Same callback received twice", "Idempotency check returns OK without re-processing"],
            ["Unauthorized Callback", "Callback from unknown IP", "Rejected with 403, logged as security event"],
            ["Concurrent Bookings", "Two users book last available spot", "Optimistic locking ensures only one succeeds"],
            ["Refund Processing", "Admin initiates refund", "Payment and booking marked as refunded, user notified"],
        ]
    )

    doc.save(os.path.join(DOCS_DIR, '05_SamaPay_Payment_Integration.docx'))
    print("Created: 05_SamaPay_Payment_Integration.docx")


# ============================================================
# DOCUMENT 6: Deployment & Setup Guide
# ============================================================
def create_doc6():
    doc = Document()
    style_doc(doc, "Deployment & Setup Guide")
    add_title_page(doc, "Deployment\n& Setup Guide")

    add_heading_styled(doc, "Table of Contents", 1)
    toc = ["1. Prerequisites", "2. Local Development Setup", "3. Environment Variables",
           "4. Database Setup", "5. Running the Application", "6. Project Scripts",
           "7. Postman Collection", "8. WebSocket Integration",
           "9. File Upload Configuration", "10. Production Deployment"]
    for item in toc:
        doc.add_paragraph(item, style='List Number')
    doc.add_page_break()

    # 1
    add_heading_styled(doc, "1. Prerequisites", 1)
    add_table(doc,
        ["Software", "Version", "Purpose"],
        [
            ["Node.js", "18+ (LTS recommended)", "JavaScript runtime"],
            ["MySQL", "8.0+", "Primary database"],
            ["Redis", "6+ (optional for dev)", "Caching, sessions, job queue"],
            ["npm", "9+", "Package manager"],
            ["Git", "Latest", "Version control"],
        ]
    )

    # 2
    add_heading_styled(doc, "2. Local Development Setup", 1)
    add_heading_styled(doc, "Step 1: Clone and Install", 2)
    add_code_block(doc, """cd project_one
npm install""")

    add_heading_styled(doc, "Step 2: Configure Environment", 2)
    add_code_block(doc, """# Copy template and edit
cp .env.example .env
# Edit .env with your database credentials and settings""")

    add_heading_styled(doc, "Step 3: Create Database", 2)
    add_code_block(doc, """mysql -u root -p -e "CREATE DATABASE tourism_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" """)

    add_heading_styled(doc, "Step 4: Seed Database", 2)
    add_code_block(doc, """npm run seed
# Creates: admin, employee, customer accounts
# Creates: 5 categories, 8 destinations""")

    add_heading_styled(doc, "Step 5: Start Server", 2)
    add_code_block(doc, """npm run dev    # Development with auto-reload
npm start      # Production mode""")

    doc.add_paragraph("Server starts on http://localhost:5000")
    doc.add_paragraph("Health check: GET http://localhost:5000/api/health")

    # 3
    add_heading_styled(doc, "3. Environment Variables", 1)
    add_table(doc,
        ["Variable", "Description", "Default/Example"],
        [
            ["NODE_ENV", "Environment mode", "development"],
            ["PORT", "Server port", "5000"],
            ["DB_HOST", "MySQL host", "localhost"],
            ["DB_PORT", "MySQL port", "3306"],
            ["DB_NAME", "Database name", "tourism_db"],
            ["DB_USER", "Database user", "root"],
            ["DB_PASS", "Database password", "(your password)"],
            ["JWT_SECRET", "Access token signing key", "(random string)"],
            ["JWT_REFRESH_SECRET", "Refresh token signing key", "(different random string)"],
            ["JWT_EXPIRES_IN", "Access token expiry", "15m"],
            ["JWT_REFRESH_EXPIRES_IN", "Refresh token expiry", "7d"],
            ["REDIS_HOST", "Redis host", "localhost"],
            ["REDIS_PORT", "Redis port", "6379"],
            ["SAMAPAY_*", "SamaPay config (see Payment doc)", "Provided by SamaPay"],
            ["MAX_FILE_SIZE", "Max upload file size in bytes", "5242880 (5MB)"],
            ["APP_URL", "Backend URL", "http://localhost:5000"],
            ["FRONTEND_URL", "Frontend URL (CORS)", "http://localhost:3000"],
        ]
    )

    # 4
    add_heading_styled(doc, "4. Database Setup", 1)
    add_heading_styled(doc, "4.1 Automatic Schema Sync", 2)
    doc.add_paragraph(
        "In development mode, Sequelize automatically syncs the schema using ALTER TABLE "
        "statements. This means you don't need to run migrations manually — just start the "
        "server and tables are created/updated automatically."
    )
    add_code_block(doc, """// In src/app.js
await sequelize.sync({ alter: process.env.NODE_ENV === 'development' });""")

    add_heading_styled(doc, "4.2 Seed Data", 2)
    doc.add_paragraph("The seed script creates the following test data:")
    add_table(doc,
        ["Account", "Email", "Password", "Role"],
        [
            ["Admin", "admin@tourism.sy", "Admin@123456", "admin"],
            ["Employee", "employee@tourism.sy", "Employee@123", "employee"],
            ["Customer", "customer@tourism.sy", "Customer@123", "customer"],
        ]
    )

    # 6
    add_heading_styled(doc, "6. Project Scripts", 1)
    add_table(doc,
        ["Script", "Command", "Description"],
        [
            ["Start", "npm start", "Run server in production mode"],
            ["Development", "npm run dev", "Run with --watch for auto-reload on file changes"],
            ["Seed", "npm run seed", "Drop all tables and recreate with sample data"],
        ]
    )

    # 7
    add_heading_styled(doc, "7. Postman Collection", 1)
    doc.add_paragraph(
        "A comprehensive Postman collection with 80+ requests is included at "
        "Tourism_System_API.postman_collection.json. Import it into Postman to test all endpoints."
    )

    add_heading_styled(doc, "7.1 Auto-Token Management", 2)
    doc.add_paragraph(
        "The collection includes test scripts that automatically capture and store tokens "
        "in collection variables when you login. This means you can:"
    )
    steps = [
        'Run "Login (Admin)" — adminToken is automatically set',
        'Run "Login (Customer)" — accessToken is automatically set',
        "All subsequent requests use the stored tokens automatically",
        "IDs (tripId, bookingId, etc.) are auto-captured from creation responses",
    ]
    for s in steps:
        doc.add_paragraph(s, style='List Bullet')

    add_heading_styled(doc, "7.2 Collection Structure", 2)
    folders = [
        ("Auth", "10 requests — register, login (3 roles), refresh, profile, avatar, password, logout"),
        ("Categories", "5 requests — full CRUD"),
        ("Destinations", "5 requests — full CRUD"),
        ("Trips", "10 requests — CRUD, search, featured, slug, images"),
        ("Hotels", "5 requests — CRUD with filters"),
        ("Transport", "5 requests — CRUD"),
        ("Packages", "5 requests — CRUD with linked items"),
        ("Bookings", "7 requests — create (trip/package), my bookings, admin list, confirm, cancel"),
        ("Payments", "6 requests — initiate, callback (success/fail), status, list, refund"),
        ("Reviews", "7 requests — create, get by entity, admin list, approve, reject, delete"),
        ("Favorites", "3 requests — toggle, list, check"),
        ("Notifications", "4 requests — list, unread count, mark read, mark all read"),
        ("Articles", "6 requests — CRUD, slug"),
        ("Admin", "9 requests — dashboard, users, audit logs, reports, CRM"),
    ]
    for name, desc in folders:
        p = doc.add_paragraph()
        run = p.add_run(f"{name}: ")
        run.bold = True
        p.add_run(desc)

    # 8
    add_heading_styled(doc, "8. WebSocket Integration", 1)
    doc.add_paragraph("The system uses Socket.io for real-time notifications. Connect from the frontend:")
    add_code_block(doc, """import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  auth: { token: 'your_jwt_access_token' }
});

socket.on('connect', () => console.log('Connected'));
socket.on('notification', (data) => {
  // Handle real-time notification
  console.log('New notification:', data);
});""")

    add_heading_styled(doc, "8.1 Notification Types", 2)
    add_table(doc,
        ["Type", "Trigger", "Contains"],
        [
            ["booking_confirmed", "Booking status → confirmed", "booking_ref"],
            ["booking_cancelled", "Booking cancelled", "booking_ref, reason"],
            ["payment_success", "SamaPay callback (S)", "booking_ref, amount"],
            ["payment_failed", "SamaPay callback (F)", "booking_ref"],
            ["refund_processed", "Admin processes refund", "booking_ref, amount"],
            ["review_approved", "Review approved by admin", "review details"],
            ["review_rejected", "Review rejected by admin", "review details"],
            ["new_offer", "New trip/package published", "item details"],
            ["trip_reminder", "Upcoming trip reminder", "trip details, date"],
            ["system", "System announcements", "message"],
        ]
    )

    # 9
    add_heading_styled(doc, "9. File Upload Configuration", 1)
    add_table(doc,
        ["Setting", "Value", "Description"],
        [
            ["Storage", "Disk (uploads/ directory)", "Files stored on local filesystem"],
            ["Max File Size", "5MB (configurable via MAX_FILE_SIZE)", "Rejects larger files"],
            ["Allowed Types", "jpg, jpeg, png, gif, webp", "MIME type + extension check"],
            ["Filename", "UUID v4 + original extension", "Prevents filename conflicts"],
            ["Trip Images", "Max 10 per upload", "Multiple file upload support"],
            ["Avatar", "Max 2MB", "Stricter limit for profile photos"],
            ["Serving", "/uploads/* static route", "Express static middleware"],
        ]
    )

    # 10
    add_heading_styled(doc, "10. Production Deployment", 1)
    add_heading_styled(doc, "10.1 Recommended Stack", 2)
    add_table(doc,
        ["Component", "Tool", "Purpose"],
        [
            ["Process Manager", "PM2", "Cluster mode, auto-restart, monitoring"],
            ["Reverse Proxy", "Nginx", "SSL termination, load balancing, gzip, static files"],
            ["Containerization", "Docker", "Reproducible deployment environment"],
            ["CI/CD", "GitHub Actions", "Automated testing, building, deployment"],
        ]
    )

    add_heading_styled(doc, "10.2 PM2 Configuration", 2)
    add_code_block(doc, """// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'tourism-api',
    script: 'src/app.js',
    instances: 'max',
    exec_mode: 'cluster',
    env_production: {
      NODE_ENV: 'production',
      PORT: 5000
    }
  }]
};

// Start: pm2 start ecosystem.config.js --env production""")

    add_heading_styled(doc, "10.3 Security Checklist for Production", 2)
    items = [
        "Set NODE_ENV=production (disables debug logging, stack traces in errors)",
        "Use strong, unique JWT_SECRET and JWT_REFRESH_SECRET (at least 64 characters)",
        "Configure SAMAPAY_ALLOWED_IPS to whitelist SamaPay's IP range",
        "Set FRONTEND_URL to your actual frontend domain for CORS",
        "Enable TLS/SSL via Nginx (required for SamaPay integration)",
        "Set up Redis for session store and rate limiter backend",
        "Configure MySQL connection pool sizes based on expected load",
        "Set up log rotation for Winston log files",
        "Enable Nginx gzip compression for API responses",
        "Set up database backups (daily automated)",
    ]
    for item in items:
        doc.add_paragraph(item, style='List Bullet')

    doc.save(os.path.join(DOCS_DIR, '06_Deployment_Setup_Guide.docx'))
    print("Created: 06_Deployment_Setup_Guide.docx")


# ============================================================
# Run all
# ============================================================
if __name__ == '__main__':
    print("Generating documentation...")
    create_doc1()
    create_doc2()
    create_doc3()
    create_doc4()
    create_doc5()
    create_doc6()
    print("\nAll documents generated successfully in docs/ folder!")
