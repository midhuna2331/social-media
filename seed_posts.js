/**
 * seed_posts.js
 * Injects rich demo posts (with images, captions, likes, comments) into the
 * existing database WITHOUT wiping users or any other data.
 *
 * Run once with:  node seed_posts.js
 */

const { initDatabase } = require("./database");

async function seedPosts() {
  const db = await initDatabase();
  console.log("Seeding demo posts...");

  // Pull real user IDs
  const users = await db.all("SELECT id, username FROM users WHERE is_active = 1 ORDER BY id LIMIT 4");
  if (users.length < 1) {
    console.error("No active users found. Run `npm run seed` first.");
    await db.close();
    return;
  }

  const uid = {};
  users.forEach(u => (uid[u.username] = u.id));
  const u1 = uid["dharshan"]     || users[0].id;
  const u2 = uid["sarah_connor"] || users[Math.min(1, users.length - 1)].id;
  const u3 = uid["alex_dev"]     || users[Math.min(2, users.length - 1)].id;
  const u4 = uid["admin"]        || users[Math.min(3, users.length - 1)].id;

  // Rich posts with beautiful Unsplash images
  const posts = [
    {
      userId: u1,
      content: "Just finished building the new Aura dashboard! Dark mode, glassmorphism cards, and smooth micro-animations everywhere. This is what premium feels like. What do you think? \u2728\uD83D\uDE80",
      image: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=900&q=80"
    },
    {
      userId: u2,
      content: "Golden hour hits different on the beach. \uD83C\uDF05 Sometimes you just need to step away from the screen and breathe in the ocean air. Recharging for the week ahead!",
      image: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80"
    },
    {
      userId: u3,
      content: "SQLite + Node.js is such an underrated combo for indie projects. Zero config, single file, lightning fast. If you haven't tried it yet you're missing out. \u26A1",
      image: "https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&w=900&q=80"
    },
    {
      userId: u2,
      content: "UI design tip: whitespace is not empty space it's breathing room for your content. Every pixel of padding you add is a gift to your user's eyes. \uD83C\uDFA8\u2728",
      image: ""
    },
    {
      userId: u1,
      content: "Morning coffee + lo-fi beats + coding = fire productivity. Currently deep in a Node.js refactor. What is your perfect coding setup?",
      image: "https://images.unsplash.com/photo-1498804103079-a6351b050096?auto=format&fit=crop&w=900&q=80"
    },
    {
      userId: u3,
      content: "Midnight city skyline from the rooftop. \uD83C\uDF03 There is something magical about cities when everyone else is asleep. Tokyo at 2AM is in a different league entirely.",
      image: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=900&q=80"
    },
    {
      userId: u4,
      content: "Reminder: great design is invisible. When everything works perfectly, users don't notice the design they just notice how good they feel using the product. \uD83D\uDCA1",
      image: ""
    },
    {
      userId: u2,
      content: "Spent the weekend hiking in the mountains. No signal, no notifications, just clean air and epic views. \uD83C\uDFD4 This is the reset every developer needs at least once a quarter.",
      image: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80"
    },
    {
      userId: u1,
      content: "New mechanical keyboard just arrived. The sound of mechanical keys while building something you love is oddly therapeutic. Currently typing this at 120 WPM!",
      image: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80"
    },
    {
      userId: u3,
      content: "Hot take: most apps are over-engineered. The best products solve one problem extremely well. Simplicity is the ultimate sophistication. Da Vinci was right. \uD83C\uDFAF",
      image: ""
    },
    {
      userId: u2,
      content: "Matcha latte art for my afternoon break. If your productivity has been low lately it might not be a discipline problem. Maybe you just need a proper break. \u2615\uD83C\uDF75",
      image: "https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=900&q=80"
    },
    {
      userId: u1,
      content: "Exploring the new CSS grid subgrid spec and it is an absolute game-changer for complex layouts! Finally we can align items across parent and child grids natively. The web platform keeps getting better!",
      image: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=80"
    }
  ];

  const postIds = [];
  for (const p of posts) {
    const result = await db.run(
      "INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)",
      [p.userId, p.content, p.image]
    );
    postIds.push(result.lastID);
    console.log("  Post #" + result.lastID + " created by user " + p.userId);
  }

  // Likes
  const likesPairs = [
    [postIds[0],  u2], [postIds[0],  u3], [postIds[0],  u4],
    [postIds[1],  u1], [postIds[1],  u3],
    [postIds[2],  u1], [postIds[2],  u2], [postIds[2],  u4],
    [postIds[3],  u1], [postIds[3],  u3],
    [postIds[4],  u2], [postIds[4],  u3],
    [postIds[5],  u1], [postIds[5],  u2], [postIds[5],  u4],
    [postIds[6],  u1], [postIds[6],  u2], [postIds[6],  u3],
    [postIds[7],  u1], [postIds[7],  u3],
    [postIds[8],  u2], [postIds[8],  u4],
    [postIds[9],  u1], [postIds[9],  u2],
    [postIds[10], u1], [postIds[10], u3],
    [postIds[11], u2], [postIds[11], u3], [postIds[11], u4]
  ];

  for (const [postId, userId] of likesPairs) {
    try {
      await db.run("INSERT OR IGNORE INTO likes (post_id, user_id) VALUES (?, ?)", [postId, userId]);
    } catch (_) {}
  }
  console.log("  " + likesPairs.length + " likes seeded");

  // Comments
  const comments = [
    [postIds[0],  u2, "This is absolutely stunning! The glassmorphism effect is incredible."],
    [postIds[0],  u3, "Dark mode looks amazing Dharshan. Are you shipping this soon?"],
    [postIds[1],  u1, "The lighting in this photo is perfect! Which beach is this?"],
    [postIds[1],  u3, "Ocean air really does hit different. I need a trip like this!"],
    [postIds[2],  u1, "Preach! SQLite is my go-to for every MVP now. Zero drama."],
    [postIds[2],  u2, "Agreed! The simplicity is unmatched for small scale projects."],
    [postIds[3],  u1, "Whitespace appreciation post! This needs way more likes."],
    [postIds[4],  u2, "Lo-fi + coffee is literally my morning religion too."],
    [postIds[5],  u2, "Tokyo 2AM sounds like a dream. Adding this to my bucket list!"],
    [postIds[5],  u1, "The reflections on the water are incredible in this shot!"],
    [postIds[6],  u1, "This is the kind of design philosophy more teams need to adopt."],
    [postIds[7],  u1, "Which mountains? The view looks absolutely breathtaking!"],
    [postIds[8],  u2, "What switches are those? The sound really does matter."],
    [postIds[8],  u3, "120 WPM is insane! I am stuck at 80 and thought that was fast."],
    [postIds[9],  u1, "100% agree. Complexity is the enemy of great products."],
    [postIds[10], u1, "Matcha over coffee, change my mind!"],
    [postIds[11], u2, "Subgrid is so good! Finally CSS grid is truly powerful."],
    [postIds[11], u3, "Just tried subgrid last week and it changed how I think about layouts!"]
  ];

  for (const [postId, userId, content] of comments) {
    try {
      await db.run(
        "INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)",
        [postId, userId, content]
      );
    } catch (_) {}
  }
  console.log("  " + comments.length + " comments seeded");

  console.log("\nDemo posts seeded! Open http://localhost:3000 to see them on the home feed.");
  await db.close();
}

seedPosts().catch(err => {
  console.error("Error seeding posts:", err);
  process.exit(1);
});
