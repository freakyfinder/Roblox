import express from "express";
import session from "express-session";
import axios from "axios";

// =====================
// ⚠️ CONFIGURATION
// =====================
// Set these as environment variables in Vercel (or locally if testing):
// ROBLOX_CLIENT_ID
// ROBLOX_CLIENT_SECRET
// ROBLOX_REDIRECT_URI  → e.g. https://your-vercel-app.vercel.app/auth/roblox/callback
// SESSION_SECRET       → any random secret string

const CLIENT_ID = process.env.ROBLOX_CLIENT_ID;
const CLIENT_SECRET = process.env.ROBLOX_CLIENT_SECRET;
const REDIRECT_URI = process.env.ROBLOX_REDIRECT_URI;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!CLIENT_ID || !CLIENT_SECRET || !REDIRECT_URI || !SESSION_SECRET) {
  console.error("❌ Missing environment variables! Set ROBLOX_CLIENT_ID, ROBLOX_CLIENT_SECRET, REDIRECT_URI, SESSION_SECRET");
  process.exit(1);
}

// =====================
// EXPRESS SETUP
// =====================
const app = express();
app.use(express.static("public"));

// Sessions
app.use(
  session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
  })
);

// =====================
// ROUTES
// =====================

// Home route (public folder serves index.html)
app.get("/", (req, res) => {
  res.sendFile("index.html", { root: "public" });
});

// Start Roblox OAuth login
app.get("/login/roblox", (req, res) => {
  const redirect = encodeURIComponent(REDIRECT_URI);
  const url = `https://apis.roblox.com/oauth/v1/authorize?client_id=${CLIENT_ID}&redirect_uri=${redirect}&response_type=code&scope=openid%20profile`;
  res.redirect(url);
});

// Callback route after Roblox login
app.get("/auth/roblox/callback", async (req, res) => {
  const code = req.query.code;
  if (!code) return res.send("❌ Missing OAuth code");

  try {
    // Exchange code for access token
    const tokenRes = await axios.post(
      "https://apis.roblox.com/oauth/v1/token",
      new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT_URI,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
      })
    );

    const accessToken = tokenRes.data.access_token;

    // Get user info
    const userInfoRes = await axios.get("https://apis.roblox.com/oauth/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    req.session.user = userInfoRes.data;

    res.redirect("/profile.html");
  } catch (err) {
    console.error(err.response?.data || err);
    res.send("❌ OAuth error. Check console for details.");
  }
});

// API for frontend to get logged-in user
app.get("/api/me", (req, res) => {
  if (!req.session.user) return res.json({ loggedIn: false });
  res.json({ loggedIn: true, user: req.session.user });
});

// Logout route
app.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/");
  });
});

// =====================
// SERVER PORT (VERCEL READY)
// =====================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
