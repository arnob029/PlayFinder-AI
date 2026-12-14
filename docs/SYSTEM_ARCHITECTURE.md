# PlayFinder AI — System Architecture

> **Status:** Proposed. Technology choices are directional preferences, not permanently finalized until confirmed during the relevant implementation phase.

---

## 1. Architecture Overview

PlayFinder AI follows a modern full-stack architecture with the following layers:

```
┌─────────────────────────────────────────────────────────┐
│                     Client Layer                        │
│         Next.js (React + TypeScript + Tailwind)         │
│         OpenStreetMap + Leaflet (Maps)                  │
│         i18n (Bangla + English)                         │
├─────────────────────────────────────────────────────────┤
│                   Application Layer                     │
│         Next.js API Routes / Server Actions             │
│         Server-side rendering + authorization           │
├─────────────────────────────────────────────────────────┤
│                    Service Layer                        │
│         Supabase (Auth, Database, Storage, Realtime)    │
│         Python FastAPI (ML services — future)           │
├─────────────────────────────────────────────────────────┤
│                     Data Layer                          │
│         PostgreSQL + PostGIS                            │
│         Supabase Row Level Security                     │
├─────────────────────────────────────────────────────────┤
│                   External Services                     │
│         OSM-compatible map tile service (see Sec. 7)    │
│         Future: Payment gateway, email, push            │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Frontend Architecture

### Technology Stack

| Technology | Purpose |
|-----------|---------|
| **Next.js** | React framework — SSR, SSG, API routes, file-based routing |
| **React** | UI component library |
| **TypeScript** | Type safety throughout the frontend |
| **Tailwind CSS** | Utility-first CSS framework |
| **shadcn/ui** | Component primitives where appropriate (not mandatory for every component) |
| **Leaflet** | Client-side map rendering library |
| **OpenStreetMap** | Map data & tile ecosystem (subject to tile usage policy; see Section 7) |

### Frontend Principles

- **Component-based architecture** — reusable, composable UI components.
- **Design system** — shared tokens for colours, typography, spacing, shadows, borders.
- **i18n-ready from Phase 1** — translation strings separated from UI components (Bangla + English).
- **Responsive design** — desktop, laptop, tablet, mobile. Mobile is particularly important.
- **SEO-friendly** — proper metadata, page titles, descriptions, canonical URLs, structured data.
- **API-integration-ready** — frontend architecture supports future backend connection without refactoring.
- **Purpose-driven layouts** — each module gets a layout suited to its function (not one template repeated).

### URL Structure

| Route | Purpose | Access |
|-------|---------|--------|
| `/` | Homepage | Public |
| `/discover` | Facility discovery | Public |
| `/discover/[division]/[district]/[area]` | Location-scoped discovery | Public |
| `/facilities/[slug]` | Facility details (unique slug) | Public |
| `/players/[username]` | Public player profile | Public |
| `/matches/[matchId]` | Match details | Public/Authenticated |
| `/login` | Login | Public |
| `/register` | Registration | Public |
| `/dashboard` | Player dashboard | Protected (Player) |
| `/owner/dashboard` | Owner dashboard | Protected (Owner) |
| `/admin/dashboard` | Admin dashboard | Protected (Admin) |

---

## 3. Backend Architecture

### Primary Backend

Next.js server-side functionality serves as the primary backend:

- **API Routes** — RESTful endpoints for frontend-backend communication.
- **Server Actions** — Server-side mutations where appropriate.
- **Server Components** — Server-side rendering with data fetching.
- **Middleware** — Authentication checks, role-based route protection.

### ML Services (Future — Phase 5/6)

- **Python FastAPI** — independent microservices for ML inference.
- **Separate deployment** — ML services run independently from the main application.
- **Communication** — REST API calls from Next.js backend to FastAPI services.
- **Fallback behaviour** — application functions normally when ML services are unavailable.

---

## 4. Database Strategy

### Primary Database

| Technology | Purpose |
|-----------|---------|
| **Supabase** | Backend-as-a-service (auth, database, storage, realtime) |
| **PostgreSQL** | Relational database |
| **PostGIS** | Geographic/spatial queries (nearby facilities, distance calculations) |

### Database Security

- **Supabase Row Level Security (RLS)** — enforced for all tables.
- **Server-side authorization** — layered on top of RLS for sensitive actions.
- **Role-based policies** — Player, Turf Owner and Super Admin.

### Key Database Constraints

- Double booking prevention at database level (row-level locks or serializable transactions).
- Payment-ready schema (extensible fields and entities, not implemented in MVP).
- Owner → facilities relationship (one-to-many, with nullable `owner_id` to support public playgrounds without registered owners).
- Separate match and booking entities with nullable foreign key linkage.
- Verified match completion before reviews are permitted.

---

## 5. Authentication

| Feature | Implementation |
|---------|---------------|
| **Provider** | Supabase Auth |
| **Methods** | Email/password (minimum) |
| **Roles** | Player, Turf Owner and Super Admin. Guests use anonymous public access. |
| **Session management** | Supabase session handling |
| **Route protection** | Next.js middleware + server-side checks |
| **RLS integration** | Auth user ID used in Row Level Security policies |

---

## 6. Storage

| Feature | Implementation |
|---------|---------------|
| **Provider** | Supabase Storage |
| **Use cases** | Facility images, profile images, promotion images |
| **Access control** | Bucket-level and object-level policies |
| **Limits** | To be determined in Phase 2 |

---

## 7. Geospatial Architecture

### Components

| Component | Role |
|-----------|------|
| **PostGIS** | Spatial queries — point-in-polygon, distance calculations, bounding box queries |
| **OpenStreetMap + Tile Provider** | Map data & tile rendering (attribution required; production tile provider to be evaluated) |
| **Leaflet** | Client-side map interaction library |

### Design Principles

- **Modular map integration** — map provider and tile source abstracted behind an interface so another provider can be introduced without rewriting the application.
- **OSM Attribution & Tile Usage Policy** — All maps using OpenStreetMap data must display `© OpenStreetMap contributors` attribution. Public `tile.openstreetmap.org` servers are NOT unlimited or guaranteed to be free for production usage; a suitable production tile provider (commercial OSM-compatible service or self-hosted tiles) must be evaluated before Phase 8 (see ADR-005).
- **Hybrid geographic data** — verified Bangladesh admin datasets + OSM + manually curated records.
- **No assumption of OSM completeness** — do not rely on OSM containing every commercial sports facility in Bangladesh.
- **Early PostGIS design** — geographic schema and indexes designed during Phase 2.

---

## 8. Real-time Features

**Strategy:** Selective real-time, not universal.

| Feature | MVP Approach |
|---------|-------------|
| Booking status updates | Supabase Realtime or appropriate refresh |
| Slot availability | Polling or refresh |
| Notifications | Database-backed, in-app |
| Match updates | Refresh or polling |
| Match chat | Deferred from MVP |

---

## 9. API Communication

| Path | Protocol | Purpose |
|------|----------|---------|
| Frontend → Next.js API | HTTP/REST | Primary application API |
| Next.js → Supabase | Supabase client SDK | Database, auth, storage, realtime |
| Next.js → FastAPI | HTTP/REST | ML inference (future) |

---

## 10. Deployment Strategy

| Component | Platform |
|-----------|----------|
| **Frontend + API** | Vercel (or appropriate alternative) |
| **Database** | Supabase (managed PostgreSQL + PostGIS) |
| **Storage** | Supabase Storage |
| **ML Services** | Google Cloud Run (or appropriate alternative — future) |
| **Code Management** | Git + GitHub |
| **Domain** | To be configured in Phase 8 |

---

## 11. Security Architecture

| Layer | Protection |
|-------|-----------|
| **Authentication** | Supabase Auth with secure session management |
| **Authorization** | Role-based access control at middleware, API, and database levels |
| **Database** | Row Level Security policies for all tables |
| **API** | Server-side input validation and authorization checks |
| **Storage** | Bucket and object-level access policies |
| **Environment** | Secure environment variable management; secrets never exposed to client |
| **Privacy** | Public profiles never expose private user information |
| **Moderation** | Human-in-the-loop for severe moderation actions |

---

## 12. Modularity Requirements

- Each module (discovery, booking, matches, reviews, etc.) should be independently maintainable.
- Map provider abstracted behind an interface layer.
- Notification system designed for multi-channel extensibility (in-app → email → push).
- ML services are optional — application functions without them.
- Payment architecture is extensible but not implemented in MVP.
