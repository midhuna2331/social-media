require("dotenv").config();
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const path = require("path");
const multer = require("multer");
const { initDatabase, getDb } = require("./database");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "super-secret-key-change-in-prod-v2";

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend static files
app.use(express.static(path.join(__dirname, "public")));

// Multer Storage Configuration for Local File Uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, "public", "uploads"));
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedMimetypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  if (allowedMimetypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only .jpg, .jpeg, .png and .webp format files are allowed!"), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 2 * 1024 * 1024 } // 2MB limit
});

// JWT Authentication Middleware & Active check
async function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ error: "Access token required" });
  }

  jwt.verify(token, JWT_SECRET, async (err, userPayload) => {
    if (err) {
      return res.status(403).json({ error: "Invalid or expired token" });
    }
    
    const db = getDb();
    try {
      const user = await db.get(
        "SELECT id, username, role, is_active FROM users WHERE id = ?",
        [userPayload.id]
      );
      if (!user) {
        return res.status(403).json({ error: "User account no longer exists" });
      }
      if (user.is_active === 0) {
        return res.status(403).json({ error: "Your account has been deactivated by the admin" });
      }
      
      req.user = { id: user.id, username: user.username, role: user.role };
      next();
    } catch (dbErr) {
      console.error("Auth middleware DB query error:", dbErr);
      return res.status(500).json({ error: "Internal authorization verify failed" });
    }
  });
}

// Admin role check middleware
function verifyAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Forbidden: Admin access only" });
  }
  next();
}

// Notification Helper
async function createNotification(db, userId, actorId, type, postId, message) {
  if (parseInt(userId) === parseInt(actorId)) return; // Don't notify self
  try {
    await db.run(
      `INSERT INTO notifications (user_id, actor_id, type, post_id, message) 
       VALUES (?, ?, ?, ?, ?)`,
      [userId, actorId, type, postId, message]
    );
  } catch (err) {
    console.error("Failed to insert notification:", err);
  }
}

// ==========================================
// FILE UPLOAD ENDPOINT
// ==========================================
app.post("/api/upload", authenticateToken, (req, res) => {
  upload.single("image")(req, res, function (err) {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ error: "File is too large. Maximum size allowed is 2MB." });
      }
      return res.status(400).json({ error: err.message });
    } else if (err) {
      return res.status(400).json({ error: err.message });
    }
    
    if (!req.file) {
      return res.status(400).json({ error: "Please select an image file to upload" });
    }
    
    // Return the relative public path
    const filePath = `/uploads/${req.file.filename}`;
    res.json({ filePath });
  });
});

// ==========================================
// AUTHENTICATION ENDPOINTS
// ==========================================

// Register User
app.post("/api/auth/register", async (req, res) => {
  const { username, email, password } = req.body;
  const db = getDb();

  if (!username || !username.trim() || !email || !email.trim() || !password || !password.trim()) {
    return res.status(400).json({ error: "All fields are required and cannot be empty" });
  }

  try {
    const existingUser = await db.get(
      "SELECT id FROM users WHERE username = ? OR email = ?",
      [username.trim(), email.trim()]
    );
    if (existingUser) {
      return res.status(400).json({ error: "Username or Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await db.run(
      "INSERT INTO users (username, email, password, display_name) VALUES (?, ?, ?, ?)",
      [username.trim(), email.trim(), hashedPassword, username.trim()]
    );

    const userId = result.lastID;
    const token = jwt.sign({ id: userId, username }, JWT_SECRET, { expiresIn: "7d" });

    res.status(201).json({
      message: "User registered successfully",
      token,
      user: { id: userId, username, email, role: "user" }
    });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Login User
app.post("/api/auth/login", async (req, res) => {
  const { usernameOrEmail, password } = req.body;
  const db = getDb();

  if (!usernameOrEmail || !usernameOrEmail.trim() || !password || !password.trim()) {
    return res.status(400).json({ error: "Username/Email and Password are required" });
  }

  try {
    const user = await db.get(
      "SELECT * FROM users WHERE username = ? OR email = ?",
      [usernameOrEmail.trim(), usernameOrEmail.trim()]
    );

    if (!user) {
      return res.status(400).json({ error: "Invalid credentials" });
    }

    if (user.is_active === 0) {
      return res.status(403).json({ error: "Your account has been deactivated by the admin" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: "7d" });

    res.json({
      message: "Login successful",
      token,
      user: { id: user.id, username: user.username, email: user.email, display_name: user.display_name, avatar: user.avatar, role: user.role }
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get Current User Profile
app.get("/api/auth/me", authenticateToken, async (req, res) => {
  const db = getDb();
  try {
    const user = await db.get(
      "SELECT id, username, email, display_name, bio, avatar, location, website, role, is_active, created_at FROM users WHERE id = ?",
      [req.user.id]
    );
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(user);
  } catch (err) {
    console.error("Auth me error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ==========================================
// POSTS ENDPOINTS (Feed, Create, Edit, Delete)
// ==========================================

// Create Post
app.post("/api/posts", authenticateToken, async (req, res) => {
  const content = req.body.content;
  const imageUrl = req.body.image_url || req.body.imageUrl;
  const db = getDb();

  const trimmedContent = content ? content.trim() : "";
  const trimmedImageUrl = imageUrl ? imageUrl.trim() : "";

  if (!trimmedContent && !trimmedImageUrl) {
    return res.status(400).json({ error: "Post content or image cannot be empty" });
  }

  try {
    const result = await db.run(
      "INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)",
      [req.user.id, trimmedContent, trimmedImageUrl]
    );

    const newPost = await db.get(
      `SELECT p.*, u.username, u.avatar, u.display_name,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS like_count,
              (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count,
              (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comment_count,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) AS liked_by_me,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) AS is_liked,
              (SELECT COUNT(*) FROM saved_posts WHERE post_id = p.id AND user_id = ?) AS bookmarked_by_me,
              (SELECT COUNT(*) FROM saved_posts WHERE post_id = p.id AND user_id = ?) AS is_saved
       FROM posts p 
       JOIN users u ON p.user_id = u.id 
       WHERE p.id = ?`,
      [req.user.id, req.user.id, req.user.id, req.user.id, result.lastID]
    );

    res.status(201).json(newPost);
  } catch (err) {
    console.error("Create post error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get Feed Posts (Blocks filtered)
app.get("/api/posts", authenticateToken, async (req, res) => {
  const db = getDb();
  try {
    const posts = await db.all(
      `SELECT p.*, u.username, u.avatar, u.display_name,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
              (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) AS liked_by_me,
              (SELECT COUNT(*) FROM saved_posts WHERE post_id = p.id AND user_id = ?) AS bookmarked_by_me
       FROM posts p
       JOIN users u ON p.user_id = u.id
       WHERE p.user_id NOT IN (SELECT blocked_id FROM blocked_users WHERE blocker_id = ?)
         AND p.user_id NOT IN (SELECT blocker_id FROM blocked_users WHERE blocked_id = ?)
       ORDER BY p.created_at DESC`,
      [req.user.id, req.user.id, req.user.id, req.user.id]
    );
    res.json(posts);
  } catch (err) {
    console.error("Get posts error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Edit Post
app.put("/api/posts/:postId", authenticateToken, async (req, res) => {
  const { postId } = req.params;
  const content = req.body.content;
  const imageUrl = req.body.image_url || req.body.imageUrl;
  const db = getDb();

  const trimmedContent = content ? content.trim() : "";
  const trimmedImageUrl = imageUrl ? imageUrl.trim() : "";

  if (!trimmedContent && !trimmedImageUrl) {
    return res.status(400).json({ error: "Post content or image cannot be empty" });
  }

  try {
    const post = await db.get("SELECT user_id FROM posts WHERE id = ?", [postId]);
    if (!post) {
      return res.status(404).json({ error: "Post not found" });
    }
    if (post.user_id !== req.user.id) {
      return res.status(403).json({ error: "You can only edit your own posts" });
    }

    await db.run(
      "UPDATE posts SET content = ?, image_url = ? WHERE id = ?",
      [trimmedContent, trimmedImageUrl, postId]
    );

    const updatedPost = await db.get(
      `SELECT p.*, u.username, u.avatar, u.display_name,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS like_count,
              (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count,
              (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comment_count,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) AS liked_by_me,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) AS is_liked,
              (SELECT COUNT(*) FROM saved_posts WHERE post_id = p.id AND user_id = ?) AS bookmarked_by_me,
              (SELECT COUNT(*) FROM saved_posts WHERE post_id = p.id AND user_id = ?) AS is_saved
       FROM posts p
       JOIN users u ON p.user_id = u.id
       WHERE p.id = ?`,
      [req.user.id, req.user.id, req.user.id, req.user.id, postId]
    );

    res.json(updatedPost);
  } catch (err) {
    console.error("Edit post error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Delete Post
app.delete("/api/posts/:postId", authenticateToken, async (req, res) => {
  const { postId } = req.params;
  const db = getDb();

  try {
    const post = await db.get("SELECT user_id FROM posts WHERE id = ?", [postId]);
    if (!post) {
      return res.status(404).json({ error: "Post not found" });
    }
    if (post.user_id !== req.user.id) {
      return res.status(403).json({ error: "You can only delete your own posts" });
    }

    await db.run("DELETE FROM posts WHERE id = ?", [postId]);
    res.json({ message: "Post deleted successfully" });
  } catch (err) {
    console.error("Delete post error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get User Specific Posts
app.get("/api/users/:userId/posts", authenticateToken, async (req, res) => {
  const { userId } = req.params;
  const db = getDb();
  try {
    const posts = await db.all(
      `SELECT p.*, u.username, u.avatar, u.display_name,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
              (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) AS liked_by_me,
              (SELECT COUNT(*) FROM saved_posts WHERE post_id = p.id AND user_id = ?) AS bookmarked_by_me
       FROM posts p
       JOIN users u ON p.user_id = u.id
       WHERE p.user_id = ?
       ORDER BY p.created_at DESC`,
      [req.user.id, req.user.id, userId]
    );
    res.json(posts);
  } catch (err) {
    console.error("Get user posts error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ==========================================
// BOOKMARKS (SAVED POSTS) ENDPOINTS
// ==========================================

// Save Post
app.post("/api/posts/:postId/save", authenticateToken, async (req, res) => {
  const { postId } = req.params;
  const db = getDb();
  try {
    await db.run(
      "INSERT OR IGNORE INTO saved_posts (user_id, post_id) VALUES (?, ?)",
      [req.user.id, postId]
    );
    res.json({ message: "Post bookmarked successfully" });
  } catch (err) {
    console.error("Save post error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Unsave Post
app.post("/api/posts/:postId/unsave", authenticateToken, async (req, res) => {
  const { postId } = req.params;
  const db = getDb();
  try {
    await db.run(
      "DELETE FROM saved_posts WHERE user_id = ? AND post_id = ?",
      [req.user.id, postId]
    );
    res.json({ message: "Post removed from bookmarks" });
  } catch (err) {
    console.error("Unsave post error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get Bookmarked Posts
app.get("/api/posts/saved", authenticateToken, async (req, res) => {
  const db = getDb();
  try {
    const posts = await db.all(
      `SELECT p.*, u.username, u.avatar, u.display_name,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
              (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) AS liked_by_me,
              1 AS bookmarked_by_me
       FROM saved_posts sp
       JOIN posts p ON sp.post_id = p.id
       JOIN users u ON p.user_id = u.id
       WHERE sp.user_id = ?
       ORDER BY sp.created_at DESC`,
      [req.user.id, req.user.id]
    );
    res.json(posts);
  } catch (err) {
    console.error("Get saved posts error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ==========================================
// SEARCH ENDPOINT
// ==========================================
app.get("/api/search", authenticateToken, async (req, res) => {
  const { q } = req.query;
  const db = getDb();

  if (!q || !q.trim()) {
    return res.status(400).json({ error: "Search query required" });
  }

  const queryStr = `%${q.trim()}%`;

  try {
    // Search users
    const users = await db.all(
      `SELECT id, username, display_name, avatar, bio 
       FROM users 
       WHERE (username LIKE ? OR display_name LIKE ? OR bio LIKE ?)
         AND role != 'admin'
         AND is_active = 1
         AND id NOT IN (SELECT blocked_id FROM blocked_users WHERE blocker_id = ?)
         AND id NOT IN (SELECT blocker_id FROM blocked_users WHERE blocked_id = ?)
       LIMIT 10`,
      [queryStr, queryStr, queryStr, req.user.id, req.user.id]
    );

    // Search posts
    const posts = await db.all(
      `SELECT p.*, u.username, u.avatar, u.display_name,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
              (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) AS liked_by_me,
              (SELECT COUNT(*) FROM saved_posts WHERE post_id = p.id AND user_id = ?) AS bookmarked_by_me
       FROM posts p
       JOIN users u ON p.user_id = u.id
       WHERE p.content LIKE ?
         AND p.user_id NOT IN (SELECT blocked_id FROM blocked_users WHERE blocker_id = ?)
         AND p.user_id NOT IN (SELECT blocker_id FROM blocked_users WHERE blocked_id = ?)
       ORDER BY p.created_at DESC 
       LIMIT 15`,
      [req.user.id, req.user.id, queryStr, req.user.id, req.user.id]
    );

    res.json({ users, posts });
  } catch (err) {
    console.error("Search error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ==========================================
// TRENDING ENDPOINT
// ==========================================
app.get("/api/posts/trending", authenticateToken, async (req, res) => {
  const db = getDb();
  try {
    const posts = await db.all(
      `SELECT p.*, u.username, u.avatar, u.display_name,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
              (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) AS liked_by_me,
              (SELECT COUNT(*) FROM saved_posts WHERE post_id = p.id AND user_id = ?) AS bookmarked_by_me
       FROM posts p
       JOIN users u ON p.user_id = u.id
       WHERE p.user_id NOT IN (SELECT blocked_id FROM blocked_users WHERE blocker_id = ?)
         AND p.user_id NOT IN (SELECT blocker_id FROM blocked_users WHERE blocked_id = ?)
       ORDER BY ((SELECT COUNT(*) FROM likes WHERE post_id = p.id) + (SELECT COUNT(*) FROM comments WHERE post_id = p.id)) DESC
       LIMIT 5`,
      [req.user.id, req.user.id, req.user.id, req.user.id]
    );
    res.json(posts);
  } catch (err) {
    console.error("Get trending posts error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ==========================================
// NOTIFICATIONS ENDPOINTS
// ==========================================

// Get list
app.get("/api/notifications", authenticateToken, async (req, res) => {
  const db = getDb();
  try {
    const notifications = await db.all(
      `SELECT n.*, u.username AS actor_username, u.avatar AS actor_avatar, p.image_url AS post_image_url
       FROM notifications n
       JOIN users u ON n.actor_id = u.id
       LEFT JOIN posts p ON n.post_id = p.id
       WHERE n.user_id = ?
       ORDER BY n.created_at DESC`,
      [req.user.id]
    );
    res.json(notifications);
  } catch (err) {
    console.error("Get notifications error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Mark all as read
app.post("/api/notifications/read", authenticateToken, async (req, res) => {
  const db = getDb();
  try {
    await db.run(
      "UPDATE notifications SET is_read = 1 WHERE user_id = ?",
      [req.user.id]
    );
    res.json({ message: "All notifications marked as read" });
  } catch (err) {
    console.error("Mark read all error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Mark specific as read
app.post("/api/notifications/:id/read", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const db = getDb();
  try {
    await db.run(
      "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?",
      [id, req.user.id]
    );
    res.json({ message: "Notification marked as read" });
  } catch (err) {
    console.error("Mark read single error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ==========================================
// LIKES ENDPOINTS
// ==========================================

// Like Post
app.post("/api/posts/:postId/like", authenticateToken, async (req, res) => {
  const { postId } = req.params;
  const db = getDb();
  try {
    // Check block list before allowing interaction
    const post = await db.get("SELECT user_id FROM posts WHERE id = ?", [postId]);
    if (!post) {
      return res.status(404).json({ error: "Post not found" });
    }
    const isBlocked = await db.get(
      `SELECT id FROM blocked_users 
       WHERE (blocker_id = ? AND blocked_id = ?) 
          OR (blocker_id = ? AND blocked_id = ?)`,
      [req.user.id, post.user_id, post.user_id, req.user.id]
    );
    if (isBlocked) {
      return res.status(403).json({ error: "Cannot like posts from a blocked user profile" });
    }

    await db.run(
      "INSERT OR IGNORE INTO likes (post_id, user_id) VALUES (?, ?)",
      [postId, req.user.id]
    );

    // Create Notification
    await createNotification(db, post.user_id, req.user.id, "like", postId, "liked your post");

    res.json({ message: "Post liked successfully" });
  } catch (err) {
    console.error("Like post error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Unlike Post
app.post("/api/posts/:postId/unlike", authenticateToken, async (req, res) => {
  const { postId } = req.params;
  const db = getDb();
  try {
    await db.run(
      "DELETE FROM likes WHERE post_id = ? AND user_id = ?",
      [postId, req.user.id]
    );
    res.json({ message: "Post unliked successfully" });
  } catch (err) {
    console.error("Unlike post error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


// ==========================================
// COMMENTS ENDPOINTS
// ==========================================

// Add Comment
app.post("/api/posts/:postId/comments", authenticateToken, async (req, res) => {
  const { postId } = req.params;
  const { content } = req.body;
  const db = getDb();

  if (!content || !content.trim()) {
    return res.status(400).json({ error: "Comment content cannot be empty" });
  }

  try {
    // Check block list before commenting
    const post = await db.get("SELECT user_id FROM posts WHERE id = ?", [postId]);
    if (!post) {
      return res.status(404).json({ error: "Post not found" });
    }
    const isBlocked = await db.get(
      `SELECT id FROM blocked_users 
       WHERE (blocker_id = ? AND blocked_id = ?) 
          OR (blocker_id = ? AND blocked_id = ?)`,
      [req.user.id, post.user_id, post.user_id, req.user.id]
    );
    if (isBlocked) {
      return res.status(403).json({ error: "Cannot comment on blocked users' posts" });
    }

    const result = await db.run(
      "INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)",
      [postId, req.user.id, content.trim()]
    );

    const newComment = await db.get(
      `SELECT c.*, u.username, u.avatar 
       FROM comments c 
       JOIN users u ON c.user_id = u.id 
       WHERE c.id = ?`,
      [result.lastID]
    );

    // Create Notification
    const truncateMsg = content.length > 20 ? `${content.substring(0, 20)}...` : content;
    await createNotification(
      db,
      post.user_id,
      req.user.id,
      "comment",
      postId,
      `commented: "${truncateMsg}"`
    );

    res.status(201).json(newComment);
  } catch (err) {
    console.error("Add comment error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Edit Comment
app.put("/api/comments/:commentId", authenticateToken, async (req, res) => {
  const { commentId } = req.params;
  const { content } = req.body;
  const db = getDb();

  if (!content || !content.trim()) {
    return res.status(400).json({ error: "Comment content cannot be empty" });
  }

  try {
    const comment = await db.get("SELECT user_id FROM comments WHERE id = ?", [commentId]);
    if (!comment) {
      return res.status(404).json({ error: "Comment not found" });
    }
    if (comment.user_id !== req.user.id) {
      return res.status(403).json({ error: "You can only edit your own comments" });
    }

    await db.run(
      "UPDATE comments SET content = ? WHERE id = ?",
      [content.trim(), commentId]
    );

    const updatedComment = await db.get(
      `SELECT c.*, u.username, u.avatar 
       FROM comments c 
       JOIN users u ON c.user_id = u.id 
       WHERE c.id = ?`,
      [commentId]
    );

    res.json(updatedComment);
  } catch (err) {
    console.error("Edit comment error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Delete Comment
app.delete("/api/comments/:commentId", authenticateToken, async (req, res) => {
  const { commentId } = req.params;
  const db = getDb();
  try {
    const comment = await db.get("SELECT user_id FROM comments WHERE id = ?", [commentId]);
    if (!comment) {
      return res.status(404).json({ error: "Comment not found" });
    }
    if (comment.user_id !== req.user.id) {
      return res.status(403).json({ error: "You can only delete your own comments" });
    }

    await db.run("DELETE FROM comments WHERE id = ?", [commentId]);
    res.json({ message: "Comment deleted successfully" });
  } catch (err) {
    console.error("Delete comment error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get Comments of a Post
app.get("/api/posts/:postId/comments", authenticateToken, async (req, res) => {
  const { postId } = req.params;
  const db = getDb();
  try {
    const comments = await db.all(
      `SELECT c.*, u.username, u.avatar 
       FROM comments c 
       JOIN users u ON c.user_id = u.id 
       WHERE c.post_id = ? 
       ORDER BY c.created_at ASC`,
      [postId]
    );
    res.json(comments);
  } catch (err) {
    console.error("Get comments error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


// ==========================================
// USERS & FOLLOW ENDPOINTS
// ==========================================

// Get suggested users to follow (Filters blocked/deactivated/admin users)
app.get("/api/users/suggestions", authenticateToken, async (req, res) => {
  const db = getDb();
  try {
    const suggestions = await db.all(
      `SELECT id, username, display_name, email, avatar, bio 
       FROM users 
       WHERE id != ? 
         AND role != 'admin'
         AND is_active = 1
         AND id NOT IN (
           SELECT following_id FROM followers WHERE follower_id = ?
         ) 
         AND id NOT IN (SELECT blocked_id FROM blocked_users WHERE blocker_id = ?)
         AND id NOT IN (SELECT blocker_id FROM blocked_users WHERE blocked_id = ?)
       LIMIT 5`,
      [req.user.id, req.user.id, req.user.id, req.user.id]
    );
    res.json(suggestions);
  } catch (err) {
    console.error("Get suggestions error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get User Profile with statistics
app.get("/api/users/:userId", authenticateToken, async (req, res) => {
  const { userId } = req.params;
  const db = getDb();
  try {
    const user = await db.get(
      `SELECT u.id, u.username, u.email, u.display_name, u.bio, u.avatar, u.location, u.website, u.role, u.is_active, u.created_at,
              (SELECT COUNT(*) FROM posts WHERE user_id = u.id) AS posts_count,
              (SELECT COUNT(*) FROM followers WHERE following_id = u.id) AS followers_count,
              (SELECT COUNT(*) FROM followers WHERE follower_id = u.id) AS following_count,
              (SELECT COUNT(*) FROM followers WHERE follower_id = ? AND following_id = u.id) AS followed_by_me,
              (SELECT COUNT(*) FROM likes WHERE post_id IN (SELECT id FROM posts WHERE user_id = u.id)) AS total_likes_received,
              (SELECT COUNT(*) FROM blocked_users WHERE blocker_id = ? AND blocked_id = u.id) AS blocked_by_me
       FROM users u
       WHERE u.id = ?`,
      [req.user.id, req.user.id, userId]
    );

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(user);
  } catch (err) {
    console.error("Get user profile error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Follow User
app.post("/api/users/:userId/follow", authenticateToken, async (req, res) => {
  const { userId } = req.params;
  const db = getDb();

  if (parseInt(userId) === req.user.id) {
    return res.status(400).json({ error: "You cannot follow yourself" });
  }

  try {
    // Check block list before following
    const isBlocked = await db.get(
      `SELECT id FROM blocked_users 
       WHERE (blocker_id = ? AND blocked_id = ?) 
          OR (blocker_id = ? AND blocked_id = ?)`,
      [req.user.id, userId, userId, req.user.id]
    );
    if (isBlocked) {
      return res.status(400).json({ error: "Cannot follow this user due to block restrictions" });
    }

    await db.run(
      "INSERT OR IGNORE INTO followers (follower_id, following_id) VALUES (?, ?)",
      [req.user.id, userId]
    );

    // Create Notification
    await createNotification(db, userId, req.user.id, "follow", null, "started following you");

    res.json({ message: "Successfully followed user" });
  } catch (err) {
    console.error("Follow error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Unfollow User
app.post("/api/users/:userId/unfollow", authenticateToken, async (req, res) => {
  const { userId } = req.params;
  const db = getDb();
  try {
    await db.run(
      "DELETE FROM followers WHERE follower_id = ? AND following_id = ?",
      [req.user.id, userId]
    );
    res.json({ message: "Successfully unfollowed user" });
  } catch (err) {
    console.error("Unfollow error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Update Profile
app.put("/api/users/profile", authenticateToken, async (req, res) => {
  const { displayName, bio, avatar, location, website } = req.body;
  const db = getDb();
  try {
    await db.run(
      `UPDATE users 
       SET display_name = ?, bio = ?, avatar = ?, location = ?, website = ? 
       WHERE id = ?`,
      [displayName || "", bio || "", avatar || "", location || "", website || "", req.user.id]
    );

    const updatedUser = await db.get(
      "SELECT id, username, email, display_name, bio, avatar, location, website FROM users WHERE id = ?",
      [req.user.id]
    );

    res.json({ message: "Profile updated successfully", user: updatedUser });
  } catch (err) {
    console.error("Update profile error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


// ==========================================
// BLOCK SYSTEM ENDPOINTS [NEW]
// ==========================================

// Block a user
app.post("/api/users/:userId/block", authenticateToken, async (req, res) => {
  const { userId } = req.params;
  const db = getDb();

  if (parseInt(userId) === req.user.id) {
    return res.status(400).json({ error: "You cannot block yourself" });
  }

  try {
    // Add block mapping
    await db.run(
      "INSERT OR IGNORE INTO blocked_users (blocker_id, blocked_id) VALUES (?, ?)",
      [req.user.id, userId]
    );

    // Remove mutual followers links instantly
    await db.run(
      `DELETE FROM followers 
       WHERE (follower_id = ? AND following_id = ?)
          OR (follower_id = ? AND following_id = ?)`,
      [req.user.id, userId, userId, req.user.id]
    );

    res.json({ message: "User blocked successfully" });
  } catch (err) {
    console.error("Block user error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Unblock a user
app.post("/api/users/:userId/unblock", authenticateToken, async (req, res) => {
  const { userId } = req.params;
  const db = getDb();

  try {
    await db.run(
      "DELETE FROM blocked_users WHERE blocker_id = ? AND blocked_id = ?",
      [req.user.id, userId]
    );
    res.json({ message: "User unblocked successfully" });
  } catch (err) {
    console.error("Unblock user error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get blocked users
app.get("/api/users/blocked", authenticateToken, async (req, res) => {
  const db = getDb();
  try {
    const list = await db.all(
      `SELECT u.id, u.username, u.display_name, u.avatar 
       FROM blocked_users b
       JOIN users u ON b.blocked_id = u.id
       WHERE b.blocker_id = ?`,
      [req.user.id]
    );
    res.json(list);
  } catch (err) {
    console.error("Get blocked users error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


// ==========================================
// REPORT SYSTEM ENDPOINTS [NEW]
// ==========================================

// Create a report
app.post("/api/reports", authenticateToken, async (req, res) => {
  const { reportedUserId, reportedPostId, reason } = req.body;
  const db = getDb();

  if (!reason || !reason.trim()) {
    return res.status(400).json({ error: "Reason is required to submit a report" });
  }

  try {
    await db.run(
      `INSERT INTO reports (reporter_id, reported_user_id, reported_post_id, reason) 
       VALUES (?, ?, ?, ?)`,
      [req.user.id, reportedUserId || null, reportedPostId || null, reason.trim()]
    );
    res.status(201).json({ message: "Content reported successfully. An admin will review it." });
  } catch (err) {
    console.error("Create report error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


// ==========================================
// REAL-TIME CHAT SYSTEM ENDPOINTS [NEW]
// ==========================================

// Fetch conversations list
app.get("/api/chat/conversations", authenticateToken, async (req, res) => {
  const db = getDb();
  try {
    const conversations = await db.all(
      `SELECT 
         u.id AS user_id,
         u.username,
         u.display_name,
         u.avatar,
         m.message AS last_message,
         m.created_at AS last_message_time,
         m.sender_id,
         (SELECT COUNT(*) FROM messages WHERE sender_id = u.id AND receiver_id = ? AND is_read = 0) AS unread_count
       FROM users u
       JOIN (
         SELECT 
           CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END AS other_user_id,
           MAX(id) AS max_msg_id
         FROM messages
         WHERE sender_id = ? OR receiver_id = ?
         GROUP BY other_user_id
       ) conv ON u.id = conv.other_user_id
       JOIN messages m ON m.id = conv.max_msg_id
       WHERE u.id NOT IN (SELECT blocked_id FROM blocked_users WHERE blocker_id = ?)
         AND u.id NOT IN (SELECT blocker_id FROM blocked_users WHERE blocked_id = ?)
       ORDER BY m.created_at DESC`,
      [req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id]
    );
    res.json(conversations);
  } catch (err) {
    console.error("Get conversations error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Fetch messages between two users
app.get("/api/chat/messages/:otherUserId", authenticateToken, async (req, res) => {
  const { otherUserId } = req.params;
  const db = getDb();

  try {
    // Mark incoming messages as read
    await db.run(
      "UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ?",
      [otherUserId, req.user.id]
    );

    // Load full log
    const messages = await db.all(
      `SELECT * FROM messages 
       WHERE (sender_id = ? AND receiver_id = ?)
          OR (sender_id = ? AND receiver_id = ?)
       ORDER BY created_at ASC`,
      [req.user.id, otherUserId, otherUserId, req.user.id]
    );
    res.json(messages);
  } catch (err) {
    console.error("Get messages error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Send new message
app.post("/api/chat/messages", authenticateToken, async (req, res) => {
  const { receiverId, message } = req.body;
  const db = getDb();

  if (!message || !message.trim()) {
    return res.status(400).json({ error: "Message content cannot be empty" });
  }

  try {
    // Check block list before messaging
    const isBlocked = await db.get(
      `SELECT id FROM blocked_users 
       WHERE (blocker_id = ? AND blocked_id = ?) 
          OR (blocker_id = ? AND blocked_id = ?)`,
      [req.user.id, receiverId, receiverId, req.user.id]
    );
    if (isBlocked) {
      return res.status(403).json({ error: "Cannot send message due to block restrictions" });
    }

    const result = await db.run(
      "INSERT INTO messages (sender_id, receiver_id, message) VALUES (?, ?, ?)",
      [req.user.id, receiverId, message.trim()]
    );

    const newMessage = await db.get("SELECT * FROM messages WHERE id = ?", [result.lastID]);
    res.status(201).json(newMessage);
  } catch (err) {
    console.error("Send message error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get unread counts
app.get("/api/chat/unread-count", authenticateToken, async (req, res) => {
  const db = getDb();
  try {
    const unread = await db.get(
      "SELECT COUNT(*) AS count FROM messages WHERE receiver_id = ? AND is_read = 0",
      [req.user.id]
    );
    res.json({ unreadCount: unread.count || 0 });
  } catch (err) {
    console.error("Get unread count error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


// ==========================================
// ADMIN DASHBOARD ENDPOINTS [NEW]
// ==========================================

// Get Admin Statistics
app.get("/api/admin/stats", authenticateToken, verifyAdmin, async (req, res) => {
  const db = getDb();
  try {
    const totalUsers = (await db.get("SELECT COUNT(*) AS count FROM users WHERE role != 'admin'")).count;
    const totalPosts = (await db.get("SELECT COUNT(*) AS count FROM posts")).count;
    const totalComments = (await db.get("SELECT COUNT(*) AS count FROM comments")).count;
    const totalReports = (await db.get("SELECT COUNT(*) AS count FROM reports WHERE status = 'pending'")).count;
    res.json({ totalUsers, totalPosts, totalComments, totalReports });
  } catch (err) {
    console.error("Get admin stats error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get Admin Reports List
app.get("/api/admin/reports", authenticateToken, verifyAdmin, async (req, res) => {
  const db = getDb();
  try {
    const reports = await db.all(
      `SELECT r.*, 
              u1.username AS reporter_username,
              u2.username AS reported_username,
              p.content AS post_content,
              p.user_id AS post_author_id,
              u3.username AS post_author_username
       FROM reports r
       JOIN users u1 ON r.reporter_id = u1.id
       LEFT JOIN users u2 ON r.reported_user_id = u2.id
       LEFT JOIN posts p ON r.reported_post_id = p.id
       LEFT JOIN users u3 ON p.user_id = u3.id
       ORDER BY r.created_at DESC`
    );
    res.json(reports);
  } catch (err) {
    console.error("Get admin reports error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Resolve a report
app.post("/api/admin/reports/:reportId/resolve", authenticateToken, verifyAdmin, async (req, res) => {
  const { reportId } = req.params;
  const db = getDb();
  try {
    await db.run("UPDATE reports SET status = 'resolved' WHERE id = ?", [reportId]);
    res.json({ message: "Report successfully resolved" });
  } catch (err) {
    console.error("Resolve report error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Toggle User Deactivation (block/unblock)
app.post("/api/admin/users/:userId/toggle-active", authenticateToken, verifyAdmin, async (req, res) => {
  const { userId } = req.params;
  const db = getDb();

  try {
    const target = await db.get("SELECT id, username, role, is_active FROM users WHERE id = ?", [userId]);
    if (!target) {
      return res.status(404).json({ error: "User not found" });
    }
    if (target.role === "admin") {
      return res.status(400).json({ error: "Cannot deactivate administrator accounts" });
    }

    const newActiveState = target.is_active === 1 ? 0 : 1;
    await db.run("UPDATE users SET is_active = ? WHERE id = ?", [newActiveState, userId]);

    res.json({
      message: `User ${target.username} has been successfully ${newActiveState === 1 ? "activated" : "deactivated"}`,
      isActive: newActiveState
    });
  } catch (err) {
    console.error("Toggle user active error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Admin Delete Post
app.delete("/api/admin/posts/:postId", authenticateToken, verifyAdmin, async (req, res) => {
  const { postId } = req.params;
  const db = getDb();
  try {
    await db.run("DELETE FROM posts WHERE id = ?", [postId]);
    res.json({ message: "Post has been deleted by administrator moderation" });
  } catch (err) {
    console.error("Admin delete post error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Admin Delete Comment
app.delete("/api/admin/comments/:commentId", authenticateToken, verifyAdmin, async (req, res) => {
  const { commentId } = req.params;
  const db = getDb();
  try {
    await db.run("DELETE FROM comments WHERE id = ?", [commentId]);
    res.json({ message: "Comment has been deleted by administrator moderation" });
  } catch (err) {
    console.error("Admin delete comment error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get all users list (Admin only)
app.get("/api/admin/users", authenticateToken, verifyAdmin, async (req, res) => {
  const db = getDb();
  try {
    const users = await db.all(
      "SELECT id, username, email, display_name, avatar, role, is_active, created_at FROM users ORDER BY created_at DESC"
    );
    res.json(users);
  } catch (err) {
    console.error("Get admin users error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Fallback SPA routing
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Initialize database and start server
async function start() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to initialize database or start server:", err);
    process.exit(1);
  }
}

start();
