const express = require('express');
const multer = require('multer');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

const API_KEY = 'fm_5c13839f86e31b9e7bdbb7bcda3aef9f9598d88f12a9a2bb';
const openai = new OpenAI({
    apiKey: API_KEY,
    baseURL: 'https://freemodel.in/v1',
    defaultHeaders: { 'Authorization': `Bearer ${API_KEY}` }
});

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({ storage: storage, limits: { fileSize: 10 * 1024 * 1024 } });

app.use(express.static('public'));
app.use(express.json());

// تابع کمکی برای تبدیل فایل به Base64
const fileToBase64 = (filePath) => {
    const data = fs.readFileSync(filePath);
    return data.toString('base64');
};

app.post('/chat', upload.array('files'), async (req, res) => {
    let uploadedFiles = [];
    try {
        const { message, selectedModel } = req.body;
        const files = req.files;
        
        let contentArray = [];
        if (message) contentArray.push({ type: "text", text: message });

        if (files && files.length > 0) {
            const textExtensions = ['.txt', '.js', '.php', '.json', '.html', '.css', '.md', '.log', '.yml', '.yaml'];

            for (const file of files) {
                uploadedFiles.push(file.path);
                const ext = path.extname(file.originalname).toLowerCase();

                if (textExtensions.includes(ext)) {
                    // اگر فایل متنی بود
                    const textContent = fs.readFileSync(file.path, 'utf8');
                    contentArray.push({ 
                        type: "text", 
                        text: `\n--- محتوای فایل: ${file.originalname} ---\n${textContent}` 
                    });
                } else if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
                    // اگر فایل عکس بود
                    const base64Image = fileToBase64(file.path);
                    contentArray.push({
                        type: "image_url",
                        image_url: { url: `data:${file.mimetype};base64,${base64Image}` }
                    });
                } else {
                    contentArray.push({ type: "text", text: `\n[فایل غیرقابل خواندن: ${file.originalname}]` });
                }
            }
        }

        const response = await openai.chat.completions.create({
            model: selectedModel || 'GPT-4o',
            messages: [{ role: "user", content: contentArray }],
        });

        uploadedFiles.forEach(f => { if (fs.existsSync(f)) fs.unlinkSync(f); });
        res.json({ reply: response.choices[0].message.content });

    } catch (error) {
        console.error('❌ Error:', error.message);
        uploadedFiles.forEach(f => { if (fs.existsSync(f)) fs.unlinkSync(f); });
        res.status(500).json({ error: error.message || 'خطای داخلی سرور' });
    }
});

app.listen(port, () => console.log(`🚀 Server running on port ${port}`));
