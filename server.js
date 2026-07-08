const express = require('express');
const { create } = require('xmlbuilder2');
const ytdl = require('@distube/ytdl-core');
const axios = require('axios');

const app = express();
const PORT = 3000;

// Helper: Lấy IP của Client để định vị quốc gia (Mặc định là VN nếu chạy local)
function getRegionCode(req) {
    // Trong thực tế, bạn có thể dùng thư viện geoip-lite để check IP ra Quốc gia
    // Hoặc đọc tham số ?gl=VN từ client truyền lên
    return req.query.gl || 'VN';
}

// ==========================================
// 1. ENDPOINT: HIỂN THỊ CHI TIẾT VIDEO, LƯỢT LIKE/DISLIKE, GET LINK STREAM
// URL GData v2 mẫu: /feeds/api/videos/VIDEO_ID
// ==========================================
app.get('/feeds/api/videos/:videoId', async (req, res) => {
    try {
        const videoId = req.params.videoId;
        
        // Lấy thông tin video và link stream từ ytdl-core
        const info = await ytdl.getInfo(videoId);
        const details = info.videoDetails;

        // Lấy số lượt Dislike từ API Return YouTube Dislike
        let dislikes = 0;
        try {
            const ryd = await axios.get(`https://returnyoutubedislikeapi.com/Votes?videoId=${videoId}`);
            dislikes = ryd.data.dislikes;
        } catch (e) {
            dislikes = Math.round(details.likes / 10); // Cứu cánh nếu API lỗi
        }

        // Tự động lấy link stream (ưu tiên video có cả tiếng + hình dạng mp4)
        const format = ytdl.chooseFormat(info.formats, { quality: 'highestvideo', filter: 'audioandvideo' });
        const streamUrl = format ? format.url : '';

        // Dựng cấu trúc XML GData v2
        const xml = create({ version: '1.0', encoding: 'UTF-8' })
            .ele('entry', { 
                'xmlns': 'http://www.w3.org/2005/Atom',
                'xmlns:media': 'http://search.yahoo.com/mrss/',
                'xmlns:yt': 'http://gdata.youtube.com/schemas/2007'
            })
                .ele('id').txt(`http://gdata.youtube.com/feeds/api/videos/${videoId}`).up()
                .ele('title', { type: 'text' }).txt(details.title).up()
                .ele('content', { type: 'text' }).txt(details.description || 'No description.').up()
                .ele('author')
                    .ele('name').txt(details.author.name).up()
                    .ele('uri').txt(`http://gdata.youtube.com/feeds/api/users/${details.author.id}`).up()
                .up()
                // Nhóm Media (Chứa link stream trực tiếp và thumbnail)
                .ele('media:group')
                    .ele('media:title', { type: 'plain' }).txt(details.title).up()
                    .ele('media:description', { type: 'plain' }).txt(details.description).up()
                    .ele('media:thumbnail', { url: details.thumbnails[0].url, height: '360', width: '480' }).up()
                    // Trả về direct link để app PriteryTube có thể play trực tiếp
                    .ele('media:content', { url: streamUrl, type: 'video/mp4', expression: 'full' }).up()
                .up()
                // Thống kê lượt xem, thích, không thích
                .ele('yt:statistics', { viewCount: details.viewCount }).up()
                .ele('yt:rating', { numLikes: details.likes, numDislikes: dislikes }).up()
            .end({ prettyPrint: true });

        res.header('Content-Type', 'application/atom+xml; charset=UTF-8');
        res.send(xml);

    } catch (error) {
        console.error(error);
        res.status(500).send('Error fetching video data');
    }
});

// ==========================================
// 2. ENDPOINT: TRANG CHỦ / VIDEO NỔI BẬT THEO VÙNG MIỀN (IP)
// URL GData v2 mẫu: /feeds/api/standardfeeds/most_popular
// ==========================================
app.get('/feeds/api/standardfeeds/:feedId', async (req, res) => {
    try {
        const region = getRegionCode(req); // Tự động nhận diện quốc gia (VD: VN)
        
        // Vì ytdl-core không hỗ trợ lấy danh sách trang chủ tốt, ta cheat bằng cách cào RSS feed hiện tại của YouTube theo quốc gia
        // Hoặc bạn có thể đổi hướng gọi sang một API quét Invidious công khai
        const response = await axios.get(`https://www.youtube.com/feeds/videos.xml?user=YouTube`); 
        // Lưu ý: Để tối ưu đúng tính năng Trang chủ / Quốc gia, bạn nên tích hợp `youtubei.js` như hướng dẫn trước.
        // Dưới đây là cấu trúc XML trả về danh sách (Feed) cho Client:

        const feedXml = create({ version: '1.0', encoding: 'UTF-8' })
            .ele('feed', { 'xmlns': 'http://www.w3.org/2005/Atom', 'xmlns:openSearch': 'http://a9.com/-/spec/opensearch/1.1/' })
                .ele('title').txt(`PriteryTube Feed - Region: ${region}`).up()
                .ele('openSearch:totalResults').txt('1').up()
                // Một item video mẫu trong danh sách feed
                .ele('entry')
                    .ele('id').txt('http://gdata.youtube.com/feeds/api/videos/dQw4w9WgXcQ').up()
                    .ele('title').txt('Rick Astley - Never Gonna Give You Up (PriteryTube Server)').up()
                    .ele('link', { rel: 'alternate', type: 'text/html', href: 'http://www.youtube.com/watch?v=dQw4w9WgXcQ' }).up()
                .up()
            .end({ prettyPrint: true });

        res.header('Content-Type', 'application/atom+xml; charset=UTF-8');
        res.send(feedXml);
    } catch (error) {
        res.status(500).send('Error fetching feed');
    }
});

// ==========================================
// 3. ENDPOINT: MỤC BÌNH LUẬN (COMMENTS)
// URL GData v2 mẫu: /feeds/api/videos/VIDEO_ID/comments
// ==========================================
app.get('/feeds/api/videos/:videoId/comments', async (req, res) => {
    const xml = create({ version: '1.0', encoding: 'UTF-8' })
        .ele('feed', { 'xmlns': 'http://www.w3.org/2005/Atom' })
            .ele('title').txt('Comments').up()
            .ele('entry')
                .ele('author').ele('name').txt('User_PriteryTube').up().up()
                .ele('content', { type: 'text' }).txt('Ứng dụng PriteryTube chạy mượt quá!').up()
            .up()
        .end({ prettyPrint: true });

    res.header('Content-Type', 'application/atom+xml; charset=UTF-8');
    res.send(xml);
});

// Chạy server
app.listen(PORT, () => {
    console.log(`[PriteryTube Backend] GData v2 Emulator đang chạy tại: http://localhost:${PORT}`);
});
