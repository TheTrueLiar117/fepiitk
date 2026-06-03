# FEP IIT Kanpur — Faculty Engagement Portal

A web platform connecting IIT Kanpur students with faculty research opportunities. Students can browse and apply for projects, professors can post openings and review applications, and admins can moderate the platform.

---

## Features

- Student and professor registration with institute email verification
- OTP-based signup (students: `@iitk.ac.in`, professors: any `.edu` / `.ac` / `.int` domain)
- Project listings with filters for department, CPI requirement, compensation, and timeline
- Students apply with a resume and cover note; professors accept, reject, or message applicants
- In-app messaging between students and professors per application
- Resume upload and admin approval before a student can apply
- Admin panel to approve/reject projects and resumes
- Events dashboard showing today, tomorrow, and yesterday's events
- Account deletion with OTP confirmation and full data cleanup

---

## Tech stack

- **Frontend** — React 19, React Router 7
- **Backend** — Firebase Cloud Functions (Node.js / Express)
- **Database** — Firestore
- **Auth** — Firebase Authentication (Email/Password)
- **File storage** — Firebase Storage (resume PDFs)
- **Email** — Nodemailer over SMTP

---

## Project structure

```
fepiitk/
├── src/
│   ├── pages/
│   │   ├── SignUp.js             # Registration for students and professors
│   │   ├── VerifyEmail.js        # OTP verification after signup
│   │   ├── Login.js              # Firebase sign-in
│   │   ├── PasswordReset.js      # Forgot password flow
│   │   ├── AuthAction.js         # Handles Firebase email action links
│   │   ├── Dashboard.js          # Home screen — events feed
│   │   ├── Projects.js           # Browse, post, and apply for projects
│   │   ├── ApplicationDetails.js # Per-application chat and status
│   │   ├── Profile.js            # Edit profile, upload resumes
│   │   ├── Admin.js              # Admin panel (approve projects/resumes)
│   │   └── AdminLogin.js         # OTP login for admins
│   ├── components/
│   │   ├── DashboardNav.js       # Navigation bar with role-aware menu
│   │   ├── ProtectedRoute.js     # Redirects unauthenticated users
│   │   ├── Navbar.js             # Public page navbar
│   │   └── Footer.js             # Footer
│   ├── services/
│   │   └── api.js                # Axios client for Cloud Functions
│   └── firebase.js               # Firebase SDK initialisation
├── functions/
│   └── index.js                  # Cloud Functions: signup, OTP, notifications, deletion
├── firestore.rules               # Firestore security rules
├── storage.rules                 # Storage security rules
└── firebase.json                 # Firebase project config
```

---

## Local development setup

### Prerequisites

- Node.js 18 or later
- A Firebase project (free Spark plan is enough) — [create one here](https://console.firebase.google.com)

### 1. Clone and install

```bash
git clone https://github.com/your-username/fepiitk.git
cd fepiitk
npm install
cd functions && npm install && cd ..
```

### 2. Configure Firebase Console

In your Firebase project, enable the following:

- **Authentication** → Sign-in method → Email/Password → Enable
- **Firestore Database** → Create database (start in test mode, then deploy rules)
- **Storage** → Get started
- **Functions** → Enabled automatically when you deploy

### 3. Set up environment variables

Copy the example file and fill in your Firebase project credentials (found in Firebase Console → Project Settings → Your Apps → SDK setup):

```bash
cp .env.example .env
```

```
REACT_APP_API_KEY=your_api_key
REACT_APP_AUTH_DOMAIN=your_project_id.firebaseapp.com
REACT_APP_PROJECT_ID=your_project_id
REACT_APP_STORAGE_BUCKET=your_project_id.appspot.com
REACT_APP_APP_ID=your_app_id
```

### 4. Configure SMTP for email (Cloud Functions)

The signup OTP and application notification emails are sent via SMTP. Set your credentials using the Firebase CLI — these are never committed to the repo:

```bash
npm install -g firebase-tools
firebase login
firebase functions:config:set smtp.user="you@example.com" smtp.pass="yourpassword" smtp.host="smtp.yourprovider.com"
```

For local testing you can use [Brevo](https://www.brevo.com), [Mailgun](https://www.mailgun.com), or Gmail (with an App Password).

> **Note:** Without SMTP configured, the signup OTP step will fail, blocking new registrations. See the [Development without email](#development-without-email) section below for a workaround.

### 5. Run the app

```bash
npm start
```

Opens at `http://localhost:3000`. The frontend talks directly to your Firebase project for Auth, Firestore, and Storage.

To also run Cloud Functions locally (for signup, OTP, and notifications):

```bash
firebase emulators:start
```

Then temporarily update `src/services/api.js` to point at the local emulator:

```js
baseURL: "http://localhost:5001/your_project_id/us-central1/api"
```

---

## Development without email

If you want to test the app locally without setting up SMTP, you can manually create a user in the Firebase Console and skip the OTP flow:

1. Go to Firebase Console → Authentication → Add user → enter any email and password
2. Go to Firestore → Create a document in the `users` collection with the same UID, and add fields: `role` (`student` or `professor`), `fullName`, `email`
3. Log in via the `/login` page directly

---

## Creating an admin account

Admin access is controlled by a Firebase custom claim (`isAdmin: true`). To grant it:

1. Make sure you have the `serviceAccountKey.json` for your project (download from Firebase Console → Project Settings → Service Accounts → Generate new private key). **Never commit this file.**
2. Run the helper script:

```bash
node make-admin.js user@example.com
```

The user will have access to the Admin Panel at `/admin` after their next login.

---

## Deploying to Firebase

```bash
npm run build
firebase deploy
```

This deploys the React app to Firebase Hosting, the Cloud Functions, and the Firestore and Storage security rules. Your site will be live at `https://your-project-id.web.app`.

---

## Contributing

Contributions are welcome. Here's the workflow:

1. Fork the repo
2. Create a branch: `git checkout -b your-feature-name`
3. Make your changes
4. Push your branch and open a Pull Request against `main`
5. A maintainer will review and merge

Please do not commit `.env`, `serviceAccountKey.json`, or any credentials. These are listed in `.gitignore` but worth double-checking before pushing.

---

## Environment variables reference

| Variable | Description |
|---|---|
| `REACT_APP_API_KEY` | Firebase Web API key |
| `REACT_APP_AUTH_DOMAIN` | Firebase Auth domain |
| `REACT_APP_PROJECT_ID` | Firebase project ID |
| `REACT_APP_STORAGE_BUCKET` | Firebase Storage bucket |
| `REACT_APP_APP_ID` | Firebase App ID |

Cloud Functions config (set via `firebase functions:config:set`):

| Key | Description |
|---|---|
| `smtp.user` | SMTP username / email address |
| `smtp.pass` | SMTP password or app password |
| `smtp.host` | SMTP host (e.g. `smtp.brevo.com`) |

---

## Notes

- Student registration is restricted to `@iitk.ac.in` email addresses. To adapt this for another institution, update `STUDENT_EMAIL_DOMAIN` in `src/pages/SignUp.js`.
- Resumes must be approved by an admin before a student can submit applications.
- Projects posted by professors start with `publishingStatus: pending` and must be approved by an admin before students can see them.
