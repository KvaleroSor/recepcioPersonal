/**
 * Solo en desarrollo (npm start): reenvía /api y el WebSocket /api/ws
 * al servidor local, igual que hace Nginx en producción.
 */
const { createProxyMiddleware } = require("http-proxy-middleware");

module.exports = function (app) {
    app.use(
        createProxyMiddleware("/api", {
            target: process.env.API_PROXY_TARGET || "http://localhost:5001",
            ws: true,
            changeOrigin: true,
        })
    );
};
