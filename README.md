# Mining Operations Platform — Unified Web Monolith (`mining-platform-web`)

Single Modular Frontend Monolith (React 19 + Vite 8 + Tailwind CSS v4 + Clarity Grid Design System) uniting the **SSO Portal** and all **8 Mining Operations Modules** on port `:5170` with lazy-loaded code splitting (`React.lazy()`), backed by 8 independent FastAPI Microservices + OIDC RS256 Identity Provider + BFF API Gateway.

## Included Modules (Single Tab, Instant Switching)
| Route | Brand | Operational Module | Backend API Base |
| :--- | :--- | :--- | :--- |
| `/` | **Portal** | Health Monitor, Redis Event Bus & Identity Directory | `/gateway/*`, `/svc/identity/api/v1` |
| `/oil` | **OilFlow** | Oil & Grease Usage Management | `/svc/oil/api/v1` |
| `/leave` | **RosterFlow** | Roster & Leave Flight Management | `/svc/leave/api/v1` |
| `/hazard` | **HazardFlow** | HSE Hazard & Unsafe Condition Report | `/svc/hazard/api/v1` |
| `/camp` | **CampFlow** | Camp Mess, Catering & Light Vehicle | `/svc/camp/api/v1` |
| `/recruitment` | **TalentFlow** | Recruitment, Bilingual CV OCR & Offers | `/svc/recruitment/api/v1` |
| `/ftw` | **SafeFit** | Daily Fit-To-Work & Fatigue Screening | `/svc/ftw/api/v1` |
| `/permit` | **MinePass** | Mine Permit, SIMPER & KIMPER Cards | `/svc/permit/api/v1` |
| `/fuel` | **FuelFlow** | FIMCS Fuel Management & Embedded AI Meter OCR | `/svc/fuel/api/v1` |

## Quick Run
```powershell
cd D:\newprojects\mining-platform-web
npm run dev
# Opens on http://localhost:5170
```
Or start the whole platform via:
```powershell
cd D:\newprojects\mining-platform-gateway
.\start-all.cmd
```
