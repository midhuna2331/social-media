const { initDatabase } = require("./database");
const bcrypt = require("bcryptjs");

async function seed() {
  // Initialize database and migrations
  const db = await initDatabase();

  console.log("Seeding database with Phase 2 advanced mockup data...");

  // Clear existing records in cascade sequence
  await db.run("DELETE FROM reports;");
  await db.run("DELETE FROM blocked_users;");
  await db.run("DELETE FROM messages;");
  await db.run("DELETE FROM notifications;");
  await db.run("DELETE FROM saved_posts;");
  await db.run("DELETE FROM likes;");
  await db.run("DELETE FROM comments;");
  await db.run("DELETE FROM followers;");
  await db.run("DELETE FROM posts;");
  await db.run("DELETE FROM users;");

  // Reset IDs
  await db.run("DELETE FROM sqlite_sequence;");

  const passwordHash = await bcrypt.hash("password123", 10);

  // 1. Seed Regular Users
  await db.run(
    `INSERT INTO users (username, email, password, display_name, bio, avatar, location, website, role, is_active) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      "dharshan",
      "dharshan@example.com",
      passwordHash,
      "Dharshan S",
      "Passionate full-stack developer & product builder. Designing premium user experiences. 🚀",
      "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
      "Bangalore, India",
      "https://dharshan.dev",
      "user",
      1
    ]
  );

  await db.run(
    `INSERT INTO users (username, email, password, display_name, bio, avatar, location, website, role, is_active) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      "sarah_connor",
      "sarah@example.com",
      passwordHash,
      "Sarah Connor",
      "UI/UX enthusiast. Exploring dark-themed interfaces, typography, and micro-animations. ✨",
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80",
      "San Francisco, CA",
      "https://sarah.design",
      "user",
      1
    ]
  );

  await db.run(
    `INSERT INTO users (username, email, password, display_name, bio, avatar, location, website, role, is_active) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      "alex_dev",
      "alex@example.com",
      passwordHash,
      "Alex Mercer",
      "System architect and coffee lover. Writing clean code in Node.js and SQL.",
      "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=150&q=80",
      "Seattle, WA",
      "https://alexdev.io",
      "user",
      1
    ]
  );

  // 2. Seed Admin User
  await db.run(
    `INSERT INTO users (username, email, password, display_name, bio, avatar, location, website, role, is_active) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      "admin",
      "admin@example.com",
      passwordHash,
      "Aura Admin Panel",
      "System administrator. Moderating posts, reports, and accounts.",
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
      "Global Operations",
      "https://aura.platform",
      "admin",
      1
    ]
  );

  console.log("Users and Admin seeded successfully.");

  // 3. Seed Posts
  await db.run(
    `INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)`,
    [
      1,
      "Welcome to Aura! I just built this premium social media platform using Vanilla HTML, CSS, JavaScript, Express, and SQLite. The design is optimized for performance and feels incredibly smooth. Let me know what you think of the balanced dark theme! ✦",
      "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80"
    ]
  );

  await db.run(
    `INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)`,
    [
      2,
      "I love how micro-interactions make user interfaces feel alive. Just look at the subtle lift on these buttons and the transitions on the sidebar links. Great UX isn't just how it looks, it's how it feels! 🎨",
      ""
    ]
  );

  await db.run(
    `INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)`,
    [
      3,
      "SQLite is incredibly underrated for small to medium scale web applications. It's self-contained, requires zero configuration, stores everything in a single file, and is blazing fast when configured correctly. Perfect choice for lightweight projects!",
      "https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&w=800&q=80"
    ]
  );

  console.log("Posts seeded successfully.");

  // 4. Seed Comments
  await db.run(
    "INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)",
    [1, 2, "This looks absolutely stunning! The color contrast is super clean and the layout is highly responsive. 🔥"]
  );

  await db.run(
    "INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)",
    [1, 3, "Super lightweight! The page loads instantly. Good job, Dharshan!"]
  );

  await db.run(
    "INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)",
    [2, 1, "Completely agree, Sarah. Smooth transitions can make a simple card layout feel extremely premium."]
  );

  console.log("Comments seeded successfully.");

  // 5. Seed Likes
  await db.run("INSERT INTO likes (post_id, user_id) VALUES (?, ?)", [1, 2]);
  await db.run("INSERT INTO likes (post_id, user_id) VALUES (?, ?)", [1, 3]);
  await db.run("INSERT INTO likes (post_id, user_id) VALUES (?, ?)", [2, 1]);

  console.log("Likes seeded successfully.");

  // 6. Seed Followers
  await db.run("INSERT INTO followers (follower_id, following_id) VALUES (?, ?)", [2, 1]);
  await db.run("INSERT INTO followers (follower_id, following_id) VALUES (?, ?)", [3, 1]);
  await db.run("INSERT INTO followers (follower_id, following_id) VALUES (?, ?)", [1, 2]);

  console.log("Followers seeded successfully.");

  // 7. Seed Saved Posts
  await db.run("INSERT INTO saved_posts (user_id, post_id) VALUES (?, ?)", [1, 2]); 
  await db.run("INSERT INTO saved_posts (user_id, post_id) VALUES (?, ?)", [2, 1]); 

  console.log("Saved posts seeded.");

  // 8. Seed Notifications
  await db.run(
    `INSERT INTO notifications (user_id, actor_id, type, post_id, message) 
     VALUES (?, ?, ?, ?, ?)`,
    [1, 2, "like", 1, "liked your post"]
  );
  await db.run(
    `INSERT INTO notifications (user_id, actor_id, type, post_id, message) 
     VALUES (?, ?, ?, ?, ?)`,
    [1, 3, "comment", 1, "commented on your post: 'Super lightweight! The page...'"]
  );
  await db.run(
    `INSERT INTO notifications (user_id, actor_id, type, post_id, message) 
     VALUES (?, ?, ?, ?, ?)`,
    [1, 2, "follow", null, "started following you"]
  );

  // 9. Seed Chat Messages [NEW]
  // Message from Dharshan (id 1) to Sarah (id 2)
  await db.run(
    `INSERT INTO messages (sender_id, receiver_id, message, is_read) VALUES (?, ?, ?, ?)`,
    [1, 2, "Hey Sarah, have you tried the new Light Theme on Aura yet?", 1]
  );
  // Message from Sarah (id 2) to Dharshan (id 1)
  await db.run(
    `INSERT INTO messages (sender_id, receiver_id, message, is_read) VALUES (?, ?, ?, ?)`,
    [2, 1, "Hey Dharshan! Yes, I just toggled it. The slate gray accents are beautiful, super smooth transition!", 0]
  );
  await db.run(
    `INSERT INTO messages (sender_id, receiver_id, message, is_read) VALUES (?, ?, ?, ?)`,
    [2, 1, "Also, the performance is incredible. ⚡", 0]
  );

  // 10. Seed Reports [NEW]
  // Report by Sarah (id 2) on Alex's post (id 3)
  await db.run(
    `INSERT INTO reports (reporter_id, reported_user_id, reported_post_id, reason) VALUES (?, ?, ?, ?)`,
    [2, 3, 3, "This post contains developer links that might need moderator review."]
  );

  console.log("Notifications, messages, and reports seeded successfully.");
  console.log("Database seeded successfully with Phase 2 advanced features mockup data!");
  await db.close();
}

seed().catch(err => {
  console.error("Error seeding database:", err);
});
