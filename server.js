const express = require('express');
const path = require('path');
const app = express();

const PORT = process.env.PORT || 3000;

// Phục vụ các file tĩnh trong thư mục 'public'
app.use(express.static(path.join(__dirname, 'public')));

// Mọi request đều trả về file index.html
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server Youtube 2017 đang chạy tại: http://localhost:${PORT}`);
});
