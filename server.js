// Optional local API server. Authentication is handled entirely by Supabase Auth.
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'BuildMySystem API', auth: 'Supabase Auth' });
});

app.listen(PORT, () => {
    console.log(`BuildMySystem API running on http://localhost:${PORT}`);
});
