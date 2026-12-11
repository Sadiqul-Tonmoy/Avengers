# Upgrade CampusFlow 2.3 → 2.4 (Windows)

1. Stop **both** Angular and backend terminals using `Ctrl+C`.
2. Back up your **current** `CampusFlow_2_3\server\data` folder (this holds your SQLite student accounts and planner data). Also keep a private backup of any `server\.env` configuration and calendar feed link settings; never commit secrets.
3. Extract `CampusFlow_2_4_Complete.zip` and open the inner folder `CampusFlow_2_4` (the folder containing `package.json`) in VS Code.
4. With **both backends stopped**, copy the old `server\data` directory into `CampusFlow_2_4\server\data`. Do not remove or rename `campusflow.db` or its WAL/SHM files. If using a custom `SQLITE_PATH`, keep that path configured instead.
5. If your old installation used `server\.env`, copy it privately into the new `server` folder. The code can run with the defaults on local Windows without one.
6. Terminal 1: `npm install` then `npm run api`.
7. Terminal 2: `npm start` and open `http://localhost:4300`.
8. Sign in with your **existing** CampusFlow account. Verify assignments and shifts are present; then test an overlapping pair of shifts and an exam.
9. Run `npm test` and `npm run build` in the new project folder.

**Do not** upload the `server\data` folder, `.env`, secrets, real screenshot rosters or private calendar links to GitHub. `.gitignore` excludes the local database, but always review `git status` before pushing.
