'use strict';
const pug = require('pug');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const fs = require('fs'); 
const argon2 = require('argon2');

// cookieからログイン中のユーザー名を取り出す
function getUsernameFromCookie(req) {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const cookies = Object.fromEntries(cookieHeader.split(';').map(c => c.trim().split('=')));
  return cookies['username'] ? decodeURIComponent(cookies['username']) : null;
}

// css読み込み
function handleStyleCssFile(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/css',
  });
  const file = fs.readFileSync('./public/style.css');
  res.end(file);
}

// トップ画面表示
function handleIndex(req, res) {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(pug.renderFile('./views/index.pug'));
}

// ログイン
async function handleLogin(req, res) {
  let body = '';
  req.on('data', (chunk) => { body += chunk; }).on('end', async () => {
    const params = new URLSearchParams(body);
    const username = params.get('username');
    const password = params.get('password');

    if (!username || !password) { res.writeHead(302, { 'Location': '/' }); return res.end(); }
    
    try {
      const user = await prisma.user.findUnique({ where: { username: username } });

      let authenticatedUser = null;

      if (user) {
        const isMatch = await argon2.verify(user.passwordHash, password);
        if (isMatch) {
          authenticatedUser = user;
          console.info(`[ログイン] おかえりなさい、${username}さん！`);
        } else {
          console.warn(`[ログイン失敗] パスワードが違います。`);
          res.writeHead(302, { 'Location': '/?error=wrong' });
          return res.end();
        }
      } else {
        const hashedPassword = await argon2.hash(password);
        authenticatedUser = await prisma.user.create({
          data: {
            username: username,
            passwordHash: hashedPassword
          }
        });
        console.info(`[新規登録] はじめまして、${username}さん！`);
      }

      res.writeHead(302, {
        'Set-Cookie': [
          `username=${encodeURIComponent(username)}; Max-Age=86400; Path=/`,
        ],
        'Location': '/goal'
      });
      res.end();
    } catch (e) { console.error(e); res.writeHead(500); res.end('Server Error'); }
  });
}

// 目標設定画面の表示
async function handleGoalIndex(req, res) {
  const username = getUsernameFromCookie(req);
  if (!username) { res.writeHead(302, { 'Location': '/' }); return res.end(); }

  try {
    const user = await prisma.user.findUnique({ where: { username: username } });
    const lastRecord = await prisma.record.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' }
    });

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    
    res.end(pug.renderFile('./views/goal.pug', { 
      username: username,
      recordId: lastRecord ? lastRecord.id : null 
    }));
  } catch (e) { console.error(e); res.writeHead(500); res.end('Server Error'); }
}

// 404エラー
function handleNotFound(req, res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('ページがみつかりません');
}

module.exports = {
  getUsernameFromCookie,
  handleStyleCssFile,
  handleIndex,
  handleLogin,
  handleGoalIndex,
  handleNotFound
};