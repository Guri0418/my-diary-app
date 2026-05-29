'use strict';
const pug = require('pug');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const util = require('./handler-util');
const crypto = require('node:crypto');
const oneTimeTokenMap = new Map();

// 日記画面の表示
async function handleDiaryIndex(req, res) {
  const username = util.getUsernameFromCookie(req);
  if (!username) { res.writeHead(302, { 'Location': '/' }); return res.end(); }

  const oneTimeToken = crypto.randomBytes(8).toString('hex');
  oneTimeTokenMap.set(username, oneTimeToken);

  const urlParams = new URL(req.url, `http://${req.headers.host}`);
  let recordId = parseInt(urlParams.searchParams.get('recordId'));

  try {
    const user = await prisma.user.findUnique({ where: { username: username } });
    
    if (!recordId) {
      const lastRecord = await prisma.record.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' }
      });
      recordId = lastRecord ? lastRecord.id : null;
    }

    const record = recordId ? await prisma.record.findUnique({ where: { id: recordId } }) : null;

    const pastRecords = await prisma.record.findMany({
      where: { userId: user.id, NOT: { diaryContent: null } },
      orderBy: { createdAt: 'desc' }
    });

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(pug.renderFile('./views/diary.pug', {
      recordId: record ? record.id : '',
      goal1: record ? record.goal1 : '未設定',
      goal2: record ? record.goal2 : '未設定',
      goal3: record ? record.goal3 : '未設定',
      pastRecords: pastRecords,
      oneTimeToken: oneTimeToken
    }));
  } catch (e) { console.error(e); res.writeHead(500); res.end('Server Error'); }
}

// 日記の保存
function handleSaveDiary(req, res) {
  const username = util.getUsernameFromCookie(req);
  if (!username) { res.writeHead(302, { 'Location': '/' }); return res.end(); }

  let body = '';
  req.on('data', (chunk) => { body += chunk; }).on('end', async () => {
    const params = new URLSearchParams(body);
    const recordId = parseInt(params.get('recordId'));
    const diaryContent = params.get('diaryContent') || '（日記の入力はありませんでした）';

    const requestedOneTimeToken = params.get('oneTimeToken');
    if (!requestedOneTimeToken) {
      util.handleNotFound(req, res);
      return;
    }
    if (oneTimeTokenMap.get(username) !== requestedOneTimeToken) {
      util.handleNotFound(req, res);
      return;
    }
    oneTimeTokenMap.delete(username);

    try {
      const user = await prisma.user.findUnique({ where: { username: username } });
      if (recordId) {
        const baseRecord = await prisma.record.findUnique({ where: { id: recordId } });

        await prisma.record.create({
          data: {
            userId: user.id,
            diaryContent: diaryContent,
            goal1: baseRecord ? baseRecord.goal1 : '未設定',
            goal2: baseRecord ? baseRecord.goal2 : '未設定',
            goal3: baseRecord ? baseRecord.goal3 : '未設定'
          }
        });
      } else {
        await prisma.record.create({
          data: {
            userId: user.id,
            diaryContent: diaryContent,
            goal1: '未設定',
            goal2: '未設定',
            goal3: '未設定'
          }
        });
      }

      res.writeHead(302, { 'Location': '/diary' });
      res.end();
    } catch (e) { console.error(e); res.writeHead(500); res.end('Server Error'); }
  });
}

module.exports = {
  handleDiaryIndex,
  handleSaveDiary
};