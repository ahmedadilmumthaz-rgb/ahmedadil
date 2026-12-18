# Production Deployment Guide — Bare-Metal VPS (Nginx + Cloudflare Origin SSL)

This guide walks through deploying **Ahmed Adil's Portfolio & Studio CMS** on a bare-metal Linux VPS (Ubuntu 22.04 / 24.04 or Debian 12) running behind **Nginx** and **Cloudflare Origin Certificates**, with a custom configurable port.

---

## 1. VPS Prerequisites

Install Node.js (v22 LTS or v24), build tools (needed for `better-sqlite3` native compilation), Nginx, and UFW:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential python3 nginx ufw

# Install Node.js 22 LTS (via NodeSource)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

node -v   # Should be v22+ or v24+
npm -v
```

---

## 2. Upload & Build the Application

```bash
sudo mkdir -p /var/www/ahmedadil-portfolio
sudo chown -R $USER:$USER /var/www/ahmedadil-portfolio

# Clone your repository (or rsync your local project excluding node_modules/.next/data)
cd /var/www/ahmedadil-portfolio
git clone <YOUR_REPO_URL> .

# Install dependencies and build production bundle
npm ci
npm run build
```

> **If copying from your Mac via `rsync`** (for example, to include your existing `data/portfolio.db` and uploaded files):
> ```bash
> rsync -avz --exclude node_modules --exclude .next --exclude .git \
>   ./ user@your-vps-ip:/var/www/ahmedadil-portfolio/
> ```
> Then on the VPS, run `npm ci && npm run build`.

---

## 3. Configure Environment & Port (`.env.production`)

Copy the example environment file and generate a strong 64-character session secret:

```bash
cd /var/www/ahmedadil-portfolio
cp .env.production.example .env.production
chmod 600 .env.production

# Generate a strong random secret
openssl rand -hex 32
```

Edit `.env.production`:

```env
NODE_ENV=production
HOST=127.0.0.1
PORT=3005
CMS_SESSION_SECRET=<paste-output-of-openssl-rand-hex-32>
```

### Changing the Port Anytime
- Set `PORT=<your-port>` in `.env.production` (e.g., `3005`, `3010`, `4000`).
- Keep `HOST=127.0.0.1` so Node only listens locally behind Nginx (never directly exposed to the public internet).
- Match the same port in Nginx's `upstream portfolio_app { server 127.0.0.1:3005; }`.

---

## 4. Set Your Production Studio CMS Admin Account

Never leave dev credentials on a live server. Run the built-in admin setup script on the VPS to set your real email and strong password:

```bash
cd /var/www/ahmedadil-portfolio
npm run admin:setup
```

*(You can also run it non-interactively: `CMS_ADMIN_EMAIL=you@yourdomain.com CMS_ADMIN_PASSWORD='YourStrongPassword!' npm run admin:setup`.)*

Ensure persistent directories are writable by the service user (`www-data` or your deploy user):

```bash
mkdir -p /var/www/ahmedadil-portfolio/data /var/www/ahmedadil-portfolio/public/uploads
sudo chown -R www-data:www-data /var/www/ahmedadil-portfolio
```

---

## 5. Run as a `systemd` Service (Auto-Start & Auto-Restart)

```bash
sudo cp /var/www/ahmedadil-portfolio/deploy/portfolio.service.example \
  /etc/systemd/system/ahmedadil-portfolio.service

# Inspect and adjust User/WorkingDirectory/ExecStart if needed
sudo nano /etc/systemd/system/ahmedadil-portfolio.service

# Enable and start
sudo systemctl daemon-reload
sudo systemctl enable --now ahmedadil-portfolio
sudo systemctl status ahmedadil-portfolio
```

Verify the Node server responds locally on your chosen port:

```bash
curl http://127.0.0.1:3005/api/health
# Expected: {"ok":true,"status":"healthy",...}
```

Check logs anytime with:
```bash
sudo journalctl -u ahmedadil-portfolio -f
```

> **Alternative (PM2):** If you prefer PM2 instead of `systemd`:
> ```bash
> sudo npm i -g pm2
> cd /var/www/ahmedadil-portfolio
> set -a && source .env.production && set +a
> pm2 start npm --name "ahmedadil-portfolio" -- run start
> pm2 save && pm2 startup
> ```

---

## 6. Install Cloudflare Origin Certificates

1. In the **Cloudflare Dashboard**, select your domain → **SSL/TLS → Overview** → set encryption mode to **Full (strict)**.
2. Go to **SSL/TLS → Origin Server → Create Certificate**:
   - Private key type: **RSA (2048)** or **ECDSA**
   - Hostnames: `yourdomain.com` and `*.yourdomain.com`
   - Certificate validity: **15 years**
   - Click **Create**.
3. Save both PEM blocks on your VPS:

```bash
sudo mkdir -p /etc/ssl/cloudflare
sudo nano /etc/ssl/cloudflare/origin.pem   # Paste Origin Certificate
sudo nano /etc/ssl/cloudflare/origin.key   # Paste Private Key

sudo chmod 644 /etc/ssl/cloudflare/origin.pem
sudo chmod 600 /etc/ssl/cloudflare/origin.key
sudo chown root:root /etc/ssl/cloudflare/origin.*
```

4. *(Recommended)* **Authenticated Origin Pulls**: Enable under **SSL/TLS → Origin Server → Authenticated Origin Pulls** so your VPS rejects direct IP requests that bypass Cloudflare, download Cloudflare's Origin Pull CA to `/etc/ssl/cloudflare/authenticated_origin_pull_ca.pem`, and uncomment the two `ssl_client_certificate` / `ssl_verify_client` lines in the Nginx config.

5. **DNS Record**: In Cloudflare **DNS → Records**, add an `A` record for `@` (and `www`) pointing to your VPS public IPv4 with **Proxy status: Proxied (Orange Cloud)**.

---

## 7. Configure Nginx Reverse Proxy

```bash
sudo cp /var/www/ahmedadil-portfolio/deploy/nginx.conf.example \
  /etc/nginx/sites-available/ahmedadil-portfolio

sudo nano /etc/nginx/sites-available/ahmedadil-portfolio
```

Update these two places in the file:
1. `upstream portfolio_app { server 127.0.0.1:3005; }` → match your `PORT` from `.env.production`.
2. `server_name yourdomain.com www.yourdomain.com;` → your actual domain.

Enable and reload Nginx:

```bash
sudo ln -sf /etc/nginx/sites-available/ahmedadil-portfolio \
  /etc/nginx/sites-enabled/ahmedadil-portfolio
sudo rm -f /etc/nginx/sites-enabled/default

sudo nginx -t
sudo systemctl reload nginx
```

> **Note on SSE & Uploads:** The provided Nginx template already sets `client_max_body_size 25M` (for CMS artwork, gallery, logo, and project uploads up to 20MB) and disables buffering on `/api/mobile/stream` so real-time Server-Sent Events work smoothly through Cloudflare & Nginx.

---

## 8. Firewall Hardening (UFW)

Keep your Node port private and only open SSH + HTTP/HTTPS:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

*(For extra security on bare metal, you can restrict ports 80/443 strictly to Cloudflare's published IP ranges.)*

---

## 9. Post-Deploy Production Checklist

1. Visit `https://yourdomain.com` and verify:
   - Dynamic Hero loads live weather for your exact coordinates.
   - HTTPS padlock is active via Cloudflare **Full (strict)**.
2. Visit `https://yourdomain.com/admin` and sign in with your `admin:setup` credentials:
   - Under **Dynamic Hero → Visitor Scene Preview Widget**, set to **Hidden** for production if you don't want public visitors manually toggling scenes.
   - Under **Dynamic Hero → Real-Life Triggers**, click **Rotate Secret** once in production so your server has a fresh live webhook/Mobile API token.
   - Replace starter projects in **Projects** with your real work and add your real links in **Site & About → Social Links**.
3. Test `https://yourdomain.com/remote` on your phone and tap **Share → Add to Home Screen** to install your 1-tap Mobile Remote!

---

## 10. Object Storage (`r2storage` — Optional / Recommended)

To store all CMS uploads (hero action cutouts, gallery images, project covers, and brand logo/favicon) on a hosted **r2storage** (S3/R2-compatible) instance instead of local disk, add these variables to `.env.production` (or `.env.local` for local dev):

```env
R2_ENDPOINT=https://cdn.example.com/s3
R2_PUBLIC_URL=https://cdn.example.com
R2_REGION=us-east-1
R2_ACCESS_KEY_ID=r2_your_access_key_id
R2_SECRET_ACCESS_KEY=your_secret_access_key
R2_BUCKET=your-bucket-name
```

- **`R2_ENDPOINT`** must end in `/s3` (the app enforces `forcePathStyle: true` and SigV4).
- **`R2_PUBLIC_URL`** is the base CDN origin **without** `/s3` or the bucket name. Mark the bucket **Public** in your `r2storage` panel so assets serve cleanly at `${R2_PUBLIC_URL}/s3/${R2_BUCKET}/uploads/...`.
- Uploaded objects are automatically organized under `uploads/characters/`, `uploads/gallery/`, `uploads/projects/`, and `uploads/brand/`, and deleting an item in the CMS automatically cleans up its object in `r2storage`.
- Presigned direct browser uploads are also available at `POST /api/admin/upload/presign` (set your bucket's `corsOrigins` in `r2storage` to your domain if using direct browser `PUT`).
- Check active storage anytime via `curl http://127.0.0.1:3000/api/health` (`"storage": "r2"` vs `"local"`).

---

## 11. Updating & Backing Up Data

All CMS content lives in:
- `data/portfolio.db` (SQLite database — actions, settings, projects, gallery, enquiries)
- Your configured `r2storage` bucket (or `public/uploads/` if using local fallback storage)

### Daily Backup Example (cron)
```bash
# Safe online SQLite backup + uploads archive
mkdir -p /var/backups/portfolio
sqlite3 /var/www/ahmedadil-portfolio/data/portfolio.db ".backup '/var/backups/portfolio/portfolio-$(date +%F).db'"
tar -czf "/var/backups/portfolio/uploads-$(date +%F).tar.gz" -C /var/www/ahmedadil-portfolio/public uploads
```

### Deploying Code Updates
```bash
cd /var/www/ahmedadil-portfolio
git pull
npm ci
npm run build
sudo systemctl restart ahmedadil-portfolio
```
