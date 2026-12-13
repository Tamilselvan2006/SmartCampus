# SmartCampus Phase 1 – Login & Approval

## Included
- Single login page with Admin / Faculty-HOD / Student role selection.
- Student login uses Register Number + Password.
- Faculty login uses Staff ID + Password.
- Admin login uses Email + Password.
- Student registration uses only Name, Department, Register Number, Email, Password.
- Faculty/HOD registration is pending until an admin approves it.
- Additional admin access requests are pending until an existing admin approves them.
- Admin dashboard shows pending Faculty and Admin requests with Approve / Reject actions.
- Existing accounts are marked approved by the migration default; existing user roles and records are preserved.

## Important database migration
1. Backup your existing `smart_campus` database first.
2. Open PowerShell and run the following from the MySQL Server bin folder or use the full executable path:

```powershell
cmd /c '"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p smart_campus < "database\migration_phase1.sql"'
```

Run this from the `SmartCampus` project folder. This is a one-time migration; do not run it twice because it adds columns/indexes.

## Backend install
```powershell
cd .\backend
npm install
```

For actual admin-request email notifications, configure `PRIMARY_ADMIN_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` in your private `.env`. Do not share `.env` or passwords. If SMTP is not configured, admin requests still appear in the Admin dashboard, but email will not be sent.

## Login identifiers
- Admin: email
- Faculty/HOD: Staff ID
- Student: Register Number

Existing accounts keep their current role and are approved by default. If an existing faculty account has no Staff ID, add a unique Staff ID to that account before using the new Faculty login.
