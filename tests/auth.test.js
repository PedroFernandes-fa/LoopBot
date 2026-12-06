/**
 * Testes unitários e de integração do sistema de autenticação,
 * validação de senha forte, sessões e controle de privilégios (Aluno vs Professor).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

process.env.LOOPBOT_DATA_FILE = path.join(os.tmpdir(), `loopbot-auth-test-${process.pid}.json`);

import {
  createSessionToken,
  hashPassword,
  validatePasswordStrength,
  verifyPassword,
  verifySessionToken
} from '../lib/auth.js';
import { resetAllUsers } from '../lib/storage.js';
import authHandler from '../api/auth.js';
import playersHandler from '../api/players.js';
import simulateHandler from '../api/simulate.js';

async function invokeHandler(handler, { method = 'GET', url = '/', body, cookie } = {}) {
  const payload = body !== undefined ? JSON.stringify(body) : '';
  const req = Readable.from(payload ? [Buffer.from(payload)] : []);
  req.method = method;
  req.url = url;
  req.headers = {};
  if (cookie) {
    req.headers.cookie = cookie;
  }

  const headers = {};
  let rawBody = '';
  const res = {
    statusCode: 200,
    setHeader(key, value) {
      headers[key.toLowerCase()] = value;
    },
    end(chunk = '') {
      rawBody += chunk;
    }
  };

  await handler(req, res);

  const setCookieHeader = headers['set-cookie'] || '';
  const cookiePair = setCookieHeader ? setCookieHeader.split(';')[0] : '';

  return {
    status: res.statusCode,
    headers,
    cookie: cookiePair,
    json: () => (rawBody ? JSON.parse(rawBody) : null)
  };
}

test('validatePasswordStrength rejeita senhas fracas e aceita senha forte', () => {
  assert.equal(validatePasswordStrength('Ab1!').valid, false); // curta (< 8)
  assert.equal(validatePasswordStrength('ABCDEF1!').valid, false); // sem minúscula
  assert.equal(validatePasswordStrength('abcdef1!').valid, false); // sem maiúscula
  assert.equal(validatePasswordStrength('Abcdefg!').valid, false); // sem número
  assert.equal(validatePasswordStrength('Abcdefg1').valid, false); // sem símbolo

  const ok = validatePasswordStrength('LoopBot1!');
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, []);
});

test('hashPassword e verifyPassword validam corretamente com salt', () => {
  const { salt, hash } = hashPassword('SenhaForte1!');
  assert.equal(verifyPassword('SenhaForte1!', salt, hash), true);
  assert.equal(verifyPassword('SenhaErrada1!', salt, hash), false);
});

test('createSessionToken e verifySessionToken detectam adulteração e expiração', () => {
  const token = createSessionToken({ id: 'u1', role: 'student' }, 60);
  const payload = verifySessionToken(token);
  assert.equal(payload.sub, 'u1');
  assert.equal(payload.role, 'student');

  assert.equal(verifySessionToken(`${token}tampered`), null);

  const expired = createSessionToken({ id: 'u1', role: 'student' }, -10);
  assert.equal(verifySessionToken(expired), null);
});

test('Fluxo de cadastro, login, /api/auth/me, privilégios e logout', async () => {
  await resetAllUsers();

  // Senha fraca no cadastro -> 400
  const weakRes = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Ana',
      email: 'ana@escola.com',
      role: 'student',
      password: 'fraca'
    }
  });
  assert.equal(weakRes.status, 400);

  // Cadastro de aluno válido -> 201 com cookie HttpOnly
  const regStudent = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Ana Silva',
      email: 'ana@escola.com',
      role: 'student',
      password: 'LoopBot1!'
    }
  });
  assert.equal(regStudent.status, 201);
  assert.equal(regStudent.json().user.role, 'student');
  assert.equal(regStudent.json().user.passwordHash, undefined);
  assert.ok(regStudent.cookie.startsWith('loopbot_session='));

  // E-mail duplicado -> 409
  const dupRes = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Outra Ana',
      email: 'ANA@escola.com',
      role: 'student',
      password: 'LoopBot1!'
    }
  });
  assert.equal(dupRes.status, 409);

  // /api/auth/me sem cookie -> 401
  const meAnon = await invokeHandler(authHandler, { method: 'GET', url: '/api/auth/me' });
  assert.equal(meAnon.status, 401);

  // /api/auth/me com cookie do aluno -> 200
  const meStudent = await invokeHandler(authHandler, {
    method: 'GET',
    url: '/api/auth/me',
    cookie: regStudent.cookie
  });
  assert.equal(meStudent.status, 200);
  assert.equal(meStudent.json().user.email, 'ana@escola.com');

  // Aluno NÃO pode acessar GET /api/players nem DELETE /api/players -> 403
  const studentList = await invokeHandler(playersHandler, {
    method: 'GET',
    cookie: regStudent.cookie
  });
  assert.equal(studentList.status, 403);

  const studentDel = await invokeHandler(playersHandler, {
    method: 'DELETE',
    cookie: regStudent.cookie
  });
  assert.equal(studentDel.status, 403);

  // Aluno consegue simular e salvar progresso
  const simRes = await invokeHandler(simulateHandler, {
    method: 'POST',
    cookie: regStudent.cookie,
    body: {
      worldIndex: 0,
      levelIndex: 0,
      blocks: [
        { id: '1', type: 'lb_andar', body: [] },
        { id: '2', type: 'lb_andar', body: [] },
        { id: '3', type: 'lb_andar', body: [] }
      ]
    }
  });
  assert.equal(simRes.status, 200);
  assert.equal(simRes.json().status, 'VICTORY');
  assert.equal(simRes.json().player.totalStars, 3);

  // Cadastro de professor -> 201
  const regTeacher = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Prof. Carlos',
      email: 'carlos@escola.com',
      role: 'teacher',
      password: 'ProfBot2@'
    }
  });
  assert.equal(regTeacher.status, 201);
  assert.equal(regTeacher.json().user.role, 'teacher');

  // Professor consegue listar alunos -> 200 (apenas alunos aparecem)
  const teacherList = await invokeHandler(playersHandler, {
    method: 'GET',
    cookie: regTeacher.cookie
  });
  assert.equal(teacherList.status, 200);
  const students = teacherList.json();
  assert.equal(students.length, 1);
  assert.equal(students[0].name, 'Ana Silva');
  assert.equal(students[0].totalStars, 3);

  // Login com senha errada -> 401
  const badLogin = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'carlos@escola.com', password: 'WrongPassword1!' }
  });
  assert.equal(badLogin.status, 401);

  // Login com senha correta -> 200
  const goodLogin = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'carlos@escola.com', password: 'ProfBot2@' }
  });
  assert.equal(goodLogin.status, 200);
  assert.equal(goodLogin.json().user.email, 'carlos@escola.com');

  // Professor apaga progresso sem excluir contas
  const clearRes = await invokeHandler(playersHandler, {
    method: 'DELETE',
    cookie: goodLogin.cookie
  });
  assert.equal(clearRes.status, 204);

  const afterClear = await invokeHandler(playersHandler, {
    method: 'GET',
    cookie: goodLogin.cookie
  });
  assert.equal(afterClear.status, 200);
  assert.equal(afterClear.json().length, 1);
  assert.equal(afterClear.json()[0].totalStars, 0);

  // Logout limpa cookie -> 204
  const logoutRes = await invokeHandler(authHandler, { method: 'POST', url: '/api/auth/logout' });
  assert.equal(logoutRes.status, 204);
  assert.match(logoutRes.headers['set-cookie'], /Max-Age=0/);
});
