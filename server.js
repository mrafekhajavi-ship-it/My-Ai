const express = require('express');
const multer = require('multer');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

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

// تغییر به upload.array برای پشتیبانی از چند فایل
const upload = multer({ 
    storage: storage,
    limits: { fileSize: 20 * 1024 * 1024 } 
});

app.use(express.static('public'));
app.use(express.json());

app.post('/chat', upload.array('files'), async (req, res) => {
    let uploadedFiles = [];
    try {
        const { message, selectedModel } = req.body;
        const files = req.files; // تغییر از req.file به req.files
        let finalMessage = message || '';

        if (files && files.length > 0) {
            for (const file of files) {
                uploadedFiles.push(file.path);
                const ext = path.extname(file.originalname).toLowerCase();
                const textExtensions = ['.txt', '.js', '.php', '.json', '.html', '.css', '.md', '.log', '.yml', '.yaml'];

                if (ext === '.zip') {
                    try {
                        const zip = new AdmZip(file.path);
                        const zipEntries = zip.getEntries();
                        let zipContent = `\n\n--- محتوای فایل‌های داخل ZIP (${file.originalname}) ---\n`;
                        zipEntries.forEach((entry) => {
                            if (!entry.isDirectory && textExtensions.includes(path.extname(entry.entryName).toLowerCase())) {
                                const content = entry.getData().toString('utf8');
                                zipContent += `\n[فایل: ${entry.entryName}]\n${content}\n`;
                            }
                        });
                        finalMessage += zipContent;
                    } catch (e) {
                        finalMessage += `\n\n[خطا در خواندن ZIP: ${file.originalname}]`;
                    }
                } else if (textExtensions.includes(ext)) {
                    const content = fs.readFileSync(file.path, 'utf8');
                    finalMessage += `\n\n--- فایل: ${file.originalname} ---\n${content}`;
                } else {
                    finalMessage += `\n\n[فایل غیرمتنی: ${file.originalname}]`;
                }
            }
        }

        const response = await openai.chat.completions.create({
            model: selectedModel || 'Claude Haiku 5.5',
            messages: [{ role: "user", content: finalMessage }],
        });

        // پاکسازی تمام فایل‌ها
        uploadedFiles.forEach(f => { if (fs.existsSync(f)) fs.unlinkSync(f); });

        res.json({ reply: response.choices[0].message.content });

    } catch (error) {
        console.error('❌ Error:', error.message);
        uploadedFiles.forEach(f => { if (fs.existsSync(f)) fs.unlinkSync(f); });
        res.status(500).json({ error: error.message || 'خطای داخلی سرور' });
    }
});

app.listen(port, () => console.log(`🚀 Server running on port ${port}`));
