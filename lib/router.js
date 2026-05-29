'use strict';
const util = require('./handler-util');
const diary = require('./diary-handler');
const pomodoro = require('./pomodoro-handler');

function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;
  if (process.env.NODE_ENV === 'production' && req.headers['x-forwarded-proto'] === 'http') {
    util.handleNotFound(req, res);
  }
  switch (pathname) {
    case '/style.css':
      util.handleStyleCssFile(req, res);
      break;

    case '/': 
      util.handleIndex(req, res); 
      break;

    case '/login': 
      if (req.method === 'POST') {
        util.handleLogin(req, res);
      } else {
        util.handleNotFound(req, res);
      }
      break;

    case '/goal': 
      util.handleGoalIndex(req, res); 
      break;

    case '/start': 
      if (req.method === 'POST') {
      pomodoro.handleStartTimer(req, res);
      } else {
        util.handleNotFound(req, res);
      }
      break;

    case '/save-diary': 
      if (req.method === 'POST') {
        diary.handleSaveDiary(req, res);
      } else {
        util.handleNotFound(req, res);
      }
      break;

    case '/diary': 
      diary.handleDiaryIndex(req, res); 
      break;

    default:
      util.handleNotFound(req, res);
      break;
  }
}

module.exports = {
  route
};