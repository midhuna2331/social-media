# Aura Social Media Platform ✦ (Phase 2 Advanced Upgrade)

Aura is a premium, modern, lightweight, and fully responsive social media platform built from scratch. It is designed to showcase modern UI/UX design patterns (light/dark modes, glassmorphism, responsive grids, loading skeletons, floating toasts), advanced database schemas, and clean full-stack engineering practices.

This version has been upgraded to **Phase 2 Advanced Level**, introducing private real-time chat polling, blocker policies, content/user reporting, local media uploads, an administrator dashboard, and hardened security filters.

---

## 🎨 Advanced Enhancements & UI Features

- **Slate Light & Dark Theme Toggle:** Clean transitions between a balanced dark theme (`#0b0f19` charcoal main) and a modern slate light theme (`#f1f5f9` gray background with white cards). Stores user preferences in `localStorage`.
- **Search System:** Search through posts (by content) and users (by name, handle, bio) using matching keyword queries in the navbar.
- **Bookmarks / Saved Feeds:** Save and unsave posts using bookmark icons 🔖. View them under the private "Saved Posts" feed tab.
- **Notifications Hub:** A notification bell icon 🔔 with unread badge counters. Logs real-time notifications for post likes, comments, and follows.
- **Content Editing & Deletion:** Post owners can edit or delete their own posts (with image URL support). Comment owners can edit or delete comments inline. Backend validates ownership strictly.
- **Rich Profiles:** Add locations, website links, bio descriptions, and custom avatars. Stats grid dynamically displays total posts, followers, following, and the **total likes received** across all posts.
- **Trending Sidebar Widget:** Shows the top 5 trending posts sorted by engagement (Likes + Comments). Clicking a trending post takes the user to it on the home feed and highlights it.

---

## 🚀 Phase 2 Advanced Features

### 💬 Private Chat System with Polling
- Users can start private chats with any active, non-blocked user.
- **Conversations View:** Displays all active conversation partners with their avatars, last message snippet, timestamp, and a badge for unread message counts.
- **Message Log:** Displays the chronological log of messages. Automatically marks incoming messages as read upon opening the chat container.
- **Interval Polling:** The client performs background polling to check for new messages and update global unread count badges in the header navbar.

### 🛡️ Block/Unblock User System
- Prevents mutual follow links: Blocking another user instantly drops any follow association between the blocker and the blocked.
- **Hides Posts & Comments:** Blocked users' posts do not show up on your feed, and you cannot view theirs.
- **Restricts Interactions:** Blocked users cannot follow, comment on posts, or private message each other. Attempted actions return descriptive HTTP 403 / 400 errors.

### 🚩 Report Post/User System
- Allows reporting of posts or profiles. Clicking the flag icon on any post or user profile opens a modal asking for a reason.
- Reports are recorded in the database and visible to administrators for moderator cleanup.

### ⚙️ Admin Dashboard (`public/admin.html`)
- **Moderation Statistics:** Real-time counters showing total active users, total posts, comments, and pending reports.
- **Pending Reports Log:** Displays details of all reports submitted (reporter, reported target, reason, date).
- **Report Resolution:** Resolve reports by clicking "Resolve".
- **Account Controls:** Admin can deactivate or activate users. Deactivating a user immediately invalidates their active token sessions.
- **Content Moderation:** Admin can delete any post or comment globally.

### 📁 Local Image Upload using Multer
- Integrates Express `multer` middleware.
- **Strict Validations:** Validates image file type (accepts only `.jpg`, `.jpeg`, `.png`, and `.webp`) and enforces a **2MB maximum size limit**.
- **Local Storage:** Uploaded files are renamed using a unique timestamp suffix and saved securely to the `public/uploads/` directory.
- **URL Support:** Standard URL images are still supported as a fallback during post creation.

---

## 🛠️ Technology Stack

- **Frontend:** HTML5, CSS3 Custom Properties (Variables), and Vanilla ES6 JavaScript (zero frameworks, no React/Tailwind).
- **Backend:** Node.js & Express.js.
- **Database:** SQLite3 (using promise-based async/await syntax via the `sqlite` wrapper).
- **Security:** Password hashing (`bcryptjs`), environment management (`dotenv`), and stateless session JWTs (`jsonwebtoken`) verified against database deactivation on every request.

---

## 📸 Screenshots & UI Showcase

*Below are placeholder sections for screenshots demonstrating the Aura Interface:*

### Desktop Home Feed (Dark Theme)
`[Screenshot Placeholder: desktop_dark_feed.png]`

### Slate Light Theme Toggle
`[Screenshot Placeholder: desktop_light_feed.png]`

### Private Real-Time Chat & Inbox
`[Screenshot Placeholder: private_chat_system.png]`

### Admin Dashboard (Stats & Reports Control)
`[Screenshot Placeholder: admin_moderator_panel.png]`

### Mobile Responsive Layout (Adaptive Bottom Bar)
`[Screenshot Placeholder: mobile_layout_responsive.png]`

---

## 🔑 Demo Credentials

To log in immediately without registering, use one of the pre-seeded accounts:

| Username | Role | Email | Password |
|---|---|---|---|
| **admin** | `admin` | `admin@example.com` | `password123` |
| **dharshan** | `user` | `dharshan@example.com` | `password123` |
| **sarah_connor** | `user` | `sarah@example.com` | `password123` |
| **alex_dev** | `user` | `alex@example.com` | `password123` |

---

## 💾 SQLite Database Tables

The database (`database.db`) uses the following relational tables with CASCADE deletes:

1. **`users`**: User registration records, login credentials, avatars, bios, site settings, roles (`admin` vs `user`), and status indicators (`is_active = 1` vs `0`).
2. **`posts`**: User posts with support for text and local/remote image references.
3. **`comments`**: Comment logs linked to posts.
4. **`likes`**: Post likes mapping user IDs to post IDs.
5. **`followers`**: Social graph links mapping followers to following IDs.
6. **`saved_posts`**: Personal bookmarks.
7. **`notifications`**: System events (likes, comments, follows).
8. **`messages`**: Private chat messages (`sender_id`, `receiver_id`, `message`, `is_read`, `created_at`).
9. **`reports`**: Moderation flags (`reporter_id`, `reported_user_id`, `reported_post_id`, `reason`, `status`, `created_at`).
10. **`blocked_users`**: User-to-user blocking map (`blocker_id`, `blocked_id`).

---

## 📡 REST API Routes

### 🔐 Authentication
* `POST /api/auth/register` - Create user account
* `POST /api/auth/login` - Authenticate credentials and return JWT token
* `GET /api/auth/me` - Retrieve current active user profile

### 📝 Posts
* `GET /api/posts` - Get home feed posts (filters out blocked content)
* `POST /api/posts` - Create a new post
* `PUT /api/posts/:postId` - Edit post content (owner only)
* `DELETE /api/posts/:postId` - Delete post (owner only)
* `GET /api/users/:userId/posts` - Get posts by a specific user

### 💬 Private Chat
* `GET /api/chat/conversations` - Fetch all unique conversation channels
* `GET /api/chat/messages/:otherUserId` - Fetch messages list (auto-reads incoming)
* `POST /api/chat/messages` - Send a message (returns 403 if blocked)
* `GET /api/chat/unread-count` - Returns global count of unread messages

### 🛡️ Block System
* `POST /api/users/:userId/block` - Blocks `userId` and deletes mutual follows
* `POST /api/users/:userId/unblock` - Unblocks `userId`
* `GET /api/users/blocked` - Retrieve list of blocked user IDs

### 🚩 Reports
* `POST /api/reports` - Submit a report for post/user profile

### 📁 Uploads
* `POST /api/upload` - Handles file upload, saves to `public/uploads/` and returns path

### ⚙️ Admin Panel
* `GET /api/admin/stats` - Moderator dashboard counters
* `GET /api/admin/reports` - List of all reported content
* `POST /api/admin/reports/:reportId/resolve` - Mark report status as resolved
* `POST /api/admin/users/:userId/toggle-active` - Deactivate/Reactivate user login
* `DELETE /api/admin/posts/:postId` - Moderator post removal
* `DELETE /api/admin/comments/:commentId` - Moderator comment removal
* `GET /api/admin/users` - List all users

---

## 🚀 Setup & Execution

### 1. Installation
Install all Node modules defined in package.json:
```bash
npm install
```

### 2. Environment Setup
Copy the example environment template into a local `.env` file:
```bash
cp .env.example .env
```
Inside `.env`, you can customize:
```env
PORT=3000
JWT_SECRET=your_jwt_secret_here
```

### 3. Seeding Data
Pre-populate the SQLite tables with Phase 2 mock data (users, posts, messages, bookmarks, notifications, reports):
```bash
npm run seed
```

### 4. Running the Server
Start the Express server:
```bash
npm start
```
Open your web browser and navigate to:
```text
http://localhost:3000
```

---

## 🧪 Final Testing Checklist

Before submitting, verify that all features work correctly by running this checklist:

- [ ] **Register/Login:** New users can sign up; active credentials authenticate successfully.
- [ ] **Create Post:** Users can compose and publish new text posts on the home feed.
- [ ] **Like/Comment/Follow:** Standard engagement metrics increment and decrement in real-time.
- [ ] **Search:** Navbar search bar matches posts content and user attributes properly.
- [ ] **Save Posts:** Bookmarking works and saved cards render under the "Saved Posts" view.
- [ ] **Notifications:** Bell alerts update in real-time for likes, comments, and new followers.
- [ ] **Chat:** Private conversations update message logs and clear unread counts on view.
- [ ] **Block User:** Blocked profiles drop mutual follows and prevent comments, messages, or feed updates.
- [ ] **Report Post/User:** Users can open report modal, select flags, and write validation reasons.
- [ ] **Admin Dashboard:** Accessing `admin.html` as administrator allows deactivating users and deleting posts/comments.
- [ ] **Upload Image:** Enforces size boundaries (<= 2MB) and type validation. Files save under `public/uploads/`.
- [ ] **Theme Toggle:** Dark/Light theme toggle works instantaneously across all pages.
- [ ] **Responsive UI:** Adaptive navigation, grids, modals, and tables fit mobile, tablet, and desktop viewports.

---

## 🎓 College Viva / Interview Explanation Guide

### 1. How does the deactivation check enforce immediate token invalidation?
Unlike traditional JWTs which are stateless and self-verifying, Aura checks the database on **every protected request**. In the `authenticateToken` middleware, we extract the user ID and query the `users` table:
```javascript
const user = await db.get("SELECT id, is_active FROM users WHERE id = ?", [userPayload.id]);
if (!user || user.is_active === 0) {
  return res.status(403).json({ error: "Your account has been deactivated by the admin" });
}
```
If an admin toggles a user to inactive, their token instantly yields a `403 Forbidden` response without waiting for token expiration.

### 2. How is the Block System structured to prevent interactions?
When user A blocks user B:
1. An entry is added to `blocked_users`.
2. Mutual follows are deleted: `DELETE FROM followers WHERE (follower_id = A AND following_id = B) OR (follower_id = B AND following_id = A)`.
3. In `GET /api/posts`, posts from user B are excluded from A's feed, and vice versa using SQL conditions:
   `p.user_id NOT IN (SELECT blocked_id FROM blocked_users WHERE blocker_id = ?) AND p.user_id NOT IN (SELECT blocker_id FROM blocked_users WHERE blocked_id = ?)`
4. For actions like follow, comments, or messages, the endpoints check if a blocking relationship exists in either direction and reject the request with `403` or `400`.

### 3. How does local image uploading work securely?
We configure `multer` with a file filter and storage limit. The backend verifies:
- **File Type:** Evaluates the file's mimetype against `["image/jpeg", "image/jpg", "image/png", "image/webp"]`.
- **File Size:** Sets a limit boundary `limits: { fileSize: 2 * 1024 * 1024 }` (2MB).
If successful, the file is saved to `/uploads/` and the server responds with the relative path.

---

## ⚠️ Known Limitations
- **Polling Overhead:** Private messaging uses interval HTTP polling, which increases server traffic as active tab count grows. In production, WebSockets or Server-Sent Events (SSE) should be preferred.
- **Upload Storage Reset:** Since images are saved locally to `public/uploads`, they will be deleted if the container/environment is reset without a persistent directory volume.
