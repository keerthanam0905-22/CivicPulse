@echo off
echo ========================================================
echo               Starting CivicPulse Platform
echo ========================================================
echo.
echo Starting FastAPI Backend on http://localhost:8000...
start cmd /k "cd backend && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"

echo Starting Vite Frontend on http://localhost:5173...
start cmd /k "cd frontend && npm run dev"

echo.
echo CivicPulse is launching!
echo Backend:  http://localhost:8000 (Docs: http://localhost:8000/docs)
echo Frontend: http://localhost:5173
echo.
echo Demo Accounts:
echo - Admin:   admin@civicpulse.gov / Admin@123
echo - Staff:   staff1@civicpulse.gov / Staff@123
echo - Citizen: citizen1@example.com / Citizen@123
echo ========================================================
pause
