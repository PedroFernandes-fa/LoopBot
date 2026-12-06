/**
 * Testes de integração do Sistema de Turmas, Cardinalidades (N:N professores,
 * N:1 alunos), Ranking e Convites por código/link (incluindo cadastro automático).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

process.env.LOOPBOT_DATA_FILE = path.join(os.tmpdir(), `loopbot-classes-test-${process.pid}.json`);

import { resetAllUsers } from '../lib/storage.js';
import authHandler from '../api/auth.js';
import simulateHandler from '../api/simulate.js';
import classesHandler from '../api/classes.js';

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
    text: () => rawBody,
    json: () => (rawBody ? JSON.parse(rawBody) : null)
  };
}

test('Sistema de turmas: criação, cardinalidades N:N e N:1, convites e ranking', async () => {
  await resetAllUsers();

  // 1. Cadastra 2 professores e 2 alunos
  const prof1 = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: { name: 'Prof. Ana', email: 'ana@prof.com', role: 'teacher', password: 'LoopBot1!' }
  });
  const prof2 = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: { name: 'Prof. Bruno', email: 'bruno@prof.com', role: 'teacher', password: 'LoopBot1!' }
  });
  const aluno1 = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: { name: 'Lucas', email: 'lucas@aluno.com', role: 'student', password: 'LoopBot1!' }
  });
  const alunoFora = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: { name: 'Visitante', email: 'fora@aluno.com', role: 'student', password: 'LoopBot1!' }
  });

  // Professor sem turmas inicialmente (0 turmas permitido)
  const emptyList = await invokeHandler(classesHandler, {
    method: 'GET',
    url: '/api/classes',
    cookie: prof1.cookie
  });
  assert.equal(emptyList.status, 200);
  assert.equal(emptyList.json().length, 0);

  // Aluno NÃO pode criar turma -> 403
  const studentCreate = await invokeHandler(classesHandler, {
    method: 'POST',
    url: '/api/classes',
    cookie: aluno1.cookie,
    body: { name: 'Turma Ilegal' }
  });
  assert.equal(studentCreate.status, 403);

  // Prof 1 cria 2 turmas (professor pode ter várias turmas)
  const turmaARes = await invokeHandler(classesHandler, {
    method: 'POST',
    url: '/api/classes',
    cookie: prof1.cookie,
    body: { name: '6º Ano A' }
  });
  assert.equal(turmaARes.status, 201);
  const turmaA = turmaARes.json().class;
  assert.equal(turmaA.teacherCount, 1);
  assert.ok(turmaA.inviteCode.length >= 6);

  const turmaBRes = await invokeHandler(classesHandler, {
    method: 'POST',
    url: '/api/classes',
    cookie: prof1.cookie,
    body: { name: '7º Ano B' }
  });
  assert.equal(turmaBRes.status, 201);
  const turmaB = turmaBRes.json().class;

  const prof1Classes = await invokeHandler(classesHandler, {
    method: 'GET',
    url: '/api/classes',
    cookie: prof1.cookie
  });
  assert.equal(prof1Classes.json().length, 2);

  // 2. Relação N:N professores e mínimo de 1 professor por turma
  // Não pode remover o único professor da Turma A -> 400
  const removeLast = await invokeHandler(classesHandler, {
    method: 'DELETE',
    url: '/api/classes/teachers',
    cookie: prof1.cookie,
    body: { classId: turmaA.id, teacherId: prof1.json().user.id }
  });
  assert.equal(removeLast.status, 400);

  // Não pode adicionar aluno como professor -> 400
  const addStudentAsTeacher = await invokeHandler(classesHandler, {
    method: 'POST',
    url: '/api/classes/teachers',
    cookie: prof1.cookie,
    body: { classId: turmaA.id, email: 'lucas@aluno.com' }
  });
  assert.equal(addStudentAsTeacher.status, 400);

  // Adiciona Prof 2 na Turma A -> agora tem 2 professores
  const addProf2 = await invokeHandler(classesHandler, {
    method: 'POST',
    url: '/api/classes/teachers',
    cookie: prof1.cookie,
    body: { classId: turmaA.id, email: 'bruno@prof.com' }
  });
  assert.equal(addProf2.status, 200);
  assert.equal(addProf2.json().class.teacherCount, 2);

  // Remove Prof 2 -> volta para 1 professor
  const removeProf2 = await invokeHandler(classesHandler, {
    method: 'DELETE',
    url: '/api/classes/teachers',
    cookie: prof1.cookie,
    body: { classId: turmaA.id, teacherId: prof2.json().user.id }
  });
  assert.equal(removeProf2.status, 200);
  assert.equal(removeProf2.json().class.teacherCount, 1);

  // 3. Convite público + regeneração de código (testando também formato de rewrite da Vercel)
  const lookupOk = await invokeHandler(classesHandler, {
    method: 'GET',
    url: `/api/classes?action=invite&code=${turmaA.inviteCode}`
  });
  assert.equal(lookupOk.status, 200);
  assert.equal(lookupOk.json().invite.name, '6º Ano A');

  const regenRes = await invokeHandler(classesHandler, {
    method: 'POST',
    url: '/api/classes/invite',
    cookie: prof1.cookie,
    body: { classId: turmaA.id }
  });
  assert.equal(regenRes.status, 200);
  const newCode = regenRes.json().class.inviteCode;
  assert.notEqual(newCode, turmaA.inviteCode);

  // Código antigo não funciona mais -> 404
  const lookupOld = await invokeHandler(classesHandler, {
    method: 'GET',
    url: `/api/classes/invite?code=${turmaA.inviteCode}`
  });
  assert.equal(lookupOld.status, 404);

  // 4. Relação N:1 alunos (entra na Turma A, bloqueado na Turma B)
  const joinA = await invokeHandler(classesHandler, {
    method: 'POST',
    url: '/api/classes/join',
    cookie: aluno1.cookie,
    body: { inviteCode: newCode }
  });
  assert.equal(joinA.status, 200);
  assert.equal(joinA.json().user.classId, turmaA.id);

  const joinB = await invokeHandler(classesHandler, {
    method: 'POST',
    url: '/api/classes/join',
    cookie: aluno1.cookie,
    body: { inviteCode: turmaB.inviteCode }
  });
  assert.equal(joinB.status, 409);

  // 5. Usuário sem conta cria conta via link de convite -> vira Aluno e entra automaticamente na Turma A
  const regViaInvite = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth?action=register',
    body: {
      name: 'Clara',
      email: 'clara@aluno.com',
      role: 'teacher', // mesmo se tentar enviar teacher, convite força student
      password: 'LoopBot2@',
      inviteCode: newCode
    }
  });
  assert.equal(regViaInvite.status, 201);
  assert.equal(regViaInvite.json().user.role, 'student');
  assert.equal(regViaInvite.json().user.classId, turmaA.id);
  assert.equal(regViaInvite.json().joinedClass.id, turmaA.id);

  // 6. Progresso e Ranking da turma
  // Clara conclui Fase 1 do Mundo 1 com 3 estrelas
  const claraWin = await invokeHandler(simulateHandler, {
    method: 'POST',
    cookie: regViaInvite.cookie,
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
  assert.equal(claraWin.status, 200);
  assert.equal(claraWin.json().status, 'VICTORY');

  // Professor visualiza detalhe e ranking (Clara em 1º com 3 estrelas, Lucas em 2º com 0)
  const detailProf = await invokeHandler(classesHandler, {
    method: 'GET',
    url: `/api/classes?action=detail&id=${turmaA.id}`,
    cookie: prof1.cookie
  });
  assert.equal(detailProf.status, 200);
  const ranking = detailProf.json().ranking;
  assert.equal(ranking.length, 2);
  assert.equal(ranking[0].rank, 1);
  assert.equal(ranking[0].name, 'Clara');
  assert.equal(ranking[0].totalStars, 3);
  assert.equal(ranking[1].rank, 2);
  assert.equal(ranking[1].name, 'Lucas');
  assert.equal(ranking[1].totalStars, 0);

  // Aluno da turma consegue ver o ranking (sem inviteCode)
  const detailStudent = await invokeHandler(classesHandler, {
    method: 'GET',
    url: `/api/classes/detail?id=${turmaA.id}`,
    cookie: aluno1.cookie
  });
  assert.equal(detailStudent.status, 200);
  assert.equal(detailStudent.json().inviteCode, undefined);
  assert.equal(detailStudent.json().ranking.length, 2);

  // Aluno de fora NÃO pode ver a turma -> 403
  const detailOutsider = await invokeHandler(classesHandler, {
    method: 'GET',
    url: `/api/classes/detail?id=${turmaA.id}`,
    cookie: alunoFora.cookie
  });
  assert.equal(detailOutsider.status, 403);

  // 7. Exportação de relatório CSV da turma
  const exportProf = await invokeHandler(classesHandler, {
    method: 'GET',
    url: `/api/classes/export?id=${turmaA.id}`,
    cookie: prof1.cookie
  });
  assert.equal(exportProf.status, 200);
  assert.match(exportProf.headers['content-type'], /text\/csv/i);
  assert.match(exportProf.headers['content-disposition'], /relatorio-6-ano-a\.csv/);
  const csvText = exportProf.text();
  assert.ok(csvText.startsWith('\uFEFFPosicao;Aluno;Email;'));
  assert.match(csvText, /1;Clara;clara@aluno\.com;1;23;/);
  assert.match(csvText, /2;Lucas;lucas@aluno\.com;0;23;/);

  // Aluno NÃO pode exportar CSV -> 403
  const exportStudent = await invokeHandler(classesHandler, {
    method: 'GET',
    url: `/api/classes/export?id=${turmaA.id}`,
    cookie: aluno1.cookie
  });
  assert.equal(exportStudent.status, 403);

  // Professor que não pertence à turma NÃO pode exportar CSV -> 403
  const exportOtherProf = await invokeHandler(classesHandler, {
    method: 'GET',
    url: `/api/classes/export?id=${turmaA.id}`,
    cookie: prof2.cookie
  });
  assert.equal(exportOtherProf.status, 403);
});
