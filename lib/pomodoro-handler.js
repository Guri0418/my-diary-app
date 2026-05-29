'use strict';
const pug = require('pug');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const util = require('./handler-util');

// タイマー画面の表示（目標の保存）
function handleStartTimer(req, res) {
  const username = util.getUsernameFromCookie(req);
  if (!username) { res.writeHead(302, { 'Location': '/' }); return res.end(); }

  let body = '';
  req.on('data', (chunk) => { body += chunk; }).on('end', async () => {
    const params = new URLSearchParams(body);
    const goal1 = params.get('goal1') || '未設定（全集中！）';
    const goal2 = params.get('goal2') || '未設定（一歩ずつ進めよう！）';
    const goal3 = params.get('goal3') || '未設定（無理せず自分のペースで！）';

    try {
      const user = await prisma.user.findUnique({ where: { username: username } });
      const newRecord = await prisma.record.create({
        data: { goal1, goal2, goal3, userId: user.id }
      });

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(pug.renderFile('./views/pomodoro.pug', {
        recordId: newRecord.id,
        goal1, goal2, goal3
      }));
    } catch (e) { console.error(e); res.writeHead(500); res.end('Server Error'); }
  });
}

module.exports = {
  handleStartTimer
};