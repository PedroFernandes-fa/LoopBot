/**
 * Camada de regras de negócio para Turmas, Professores (N:N, min 1),
 * Alunos (N:1, max 1 turma por aluno), Ranking e Convites por código/link.
 */
import crypto from 'node:crypto';
import { createHttpError } from './http-helpers.js';
import { normalizeEmail, readStore, toPublicUser, writeStore } from './storage.js';

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INVITE_CODE_LENGTH = 6;

export function normalizeClassName(rawName) {
  if (typeof rawName !== 'string') return '';
  return rawName.replace(/[<>&]/g, '').trim().slice(0, 60);
}

export function normalizeInviteCode(rawCode) {
  if (typeof rawCode !== 'string') return '';
  return rawCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

function generateInviteCode(existingClasses) {
  const used = new Set(Object.values(existingClasses).map((c) => c.inviteCode));
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const bytes = crypto.randomBytes(INVITE_CODE_LENGTH);
    let code = '';
    for (let i = 0; i < INVITE_CODE_LENGTH; i += 1) {
      code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
    }
    if (!used.has(code)) return code;
  }
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function getClassTeachers(cls, store) {
  return (cls.teacherIds || [])
    .map((id) => store.users[id])
    .filter(Boolean)
    .map((t) => ({
      id: t.id,
      name: t.name,
      email: t.email
    }));
}

function getClassStudents(cls, store) {
  return Object.values(store.users)
    .filter((u) => u.role === 'student' && u.classId === cls.id)
    .map((u) => toPublicUser(u));
}

export function buildClassRanking(cls, store) {
  const students = getClassStudents(cls, store);
  students.sort(
    (a, b) =>
      b.totalStars - a.totalStars ||
      b.completedLevels - a.completedLevels ||
      a.name.localeCompare(b.name, 'pt-BR')
  );
  return students.map((student, index) => ({
    rank: index + 1,
    ...student
  }));
}

function toClassSummary(cls, store, { includeInviteCode = false } = {}) {
  const teachers = getClassTeachers(cls, store);
  const students = getClassStudents(cls, store);
  const summary = {
    id: cls.id,
    name: cls.name,
    teacherIds: [...cls.teacherIds],
    teachers,
    teacherCount: teachers.length,
    studentCount: students.length,
    createdAt: cls.createdAt
  };
  if (includeInviteCode) {
    summary.inviteCode = cls.inviteCode;
  }
  return summary;
}

export async function createClass(teacherId, rawName) {
  const name = normalizeClassName(rawName);
  if (name.length < 2) {
    throw createHttpError(400, 'Informe um nome de turma com pelo menos 2 caracteres.');
  }

  const store = await readStore();
  const teacher = store.users[teacherId];
  if (!teacher || teacher.role !== 'teacher') {
    throw createHttpError(403, 'Apenas professores podem criar turmas.');
  }

  const cls = {
    id: crypto.randomUUID(),
    name,
    inviteCode: generateInviteCode(store.classes),
    teacherIds: [teacher.id],
    createdAt: new Date().toISOString()
  };

  store.classes[cls.id] = cls;
  await writeStore(store);
  return toClassSummary(cls, store, { includeInviteCode: true });
}

export async function listClassesForUser(user) {
  const store = await readStore();

  if (user.role === 'teacher') {
    return Object.values(store.classes)
      .filter((cls) => Array.isArray(cls.teacherIds) && cls.teacherIds.includes(user.id))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((cls) => toClassSummary(cls, store, { includeInviteCode: true }));
  }

  const record = store.users[user.id];
  if (!record || !record.classId) return [];
  const cls = store.classes[record.classId];
  if (!cls) return [];
  return [toClassSummary(cls, store, { includeInviteCode: false })];
}

export async function getClassDetails(classId, requesterUser) {
  if (!classId) {
    throw createHttpError(400, 'Informe o identificador da turma.');
  }

  const store = await readStore();
  const cls = store.classes[classId];
  if (!cls) {
    throw createHttpError(404, 'Turma não encontrada.');
  }

  const isTeacherMember =
    requesterUser.role === 'teacher' &&
    Array.isArray(cls.teacherIds) &&
    cls.teacherIds.includes(requesterUser.id);

  const studentRecord = store.users[requesterUser.id];
  const isStudentMember =
    requesterUser.role === 'student' &&
    Boolean(studentRecord && studentRecord.classId === cls.id);

  if (!isTeacherMember && !isStudentMember) {
    throw createHttpError(403, 'Você não tem permissão para visualizar esta turma.');
  }

  return {
    ...toClassSummary(cls, store, { includeInviteCode: isTeacherMember }),
    ranking: buildClassRanking(cls, store)
  };
}

export async function findClassByInviteCode(rawCode) {
  const code = normalizeInviteCode(rawCode);
  if (!code) return null;
  const store = await readStore();
  const cls = Object.values(store.classes).find((c) => c.inviteCode === code);
  if (!cls) return null;
  return {
    id: cls.id,
    name: cls.name,
    inviteCode: cls.inviteCode
  };
}

export async function regenerateInviteCode(classId, teacherId) {
  if (!classId) {
    throw createHttpError(400, 'Informe o identificador da turma.');
  }

  const store = await readStore();
  const cls = store.classes[classId];
  if (!cls) {
    throw createHttpError(404, 'Turma não encontrada.');
  }
  if (!cls.teacherIds.includes(teacherId)) {
    throw createHttpError(403, 'Apenas professores da turma podem gerar novos códigos de convite.');
  }

  cls.inviteCode = generateInviteCode(store.classes);
  await writeStore(store);
  return toClassSummary(cls, store, { includeInviteCode: true });
}

export async function joinClassByCode(studentId, rawCode) {
  const code = normalizeInviteCode(rawCode);
  if (!code) {
    throw createHttpError(400, 'Informe um código de convite válido.');
  }

  const store = await readStore();
  const student = store.users[studentId];
  if (!student || student.role !== 'student') {
    throw createHttpError(403, 'Apenas contas de Aluno podem ingressar em uma turma por convite.');
  }

  const cls = Object.values(store.classes).find((c) => c.inviteCode === code);
  if (!cls) {
    throw createHttpError(404, 'Código de convite inválido ou expirado.');
  }

  if (student.classId && student.classId !== cls.id) {
    throw createHttpError(409, 'Você já participa de outra turma. Um aluno pode estar em apenas uma turma.');
  }

  student.classId = cls.id;
  await writeStore(store);

  return {
    user: toPublicUser(student),
    joinedClass: toClassSummary(cls, store, { includeInviteCode: false })
  };
}

export async function addTeacherToClass(classId, requesterId, rawEmail) {
  if (!classId) {
    throw createHttpError(400, 'Informe o identificador da turma.');
  }
  const email = normalizeEmail(rawEmail);
  if (!email) {
    throw createHttpError(400, 'Informe o e-mail do professor a adicionar.');
  }

  const store = await readStore();
  const cls = store.classes[classId];
  if (!cls) {
    throw createHttpError(404, 'Turma não encontrada.');
  }
  if (!cls.teacherIds.includes(requesterId)) {
    throw createHttpError(403, 'Apenas professores da turma podem adicionar outros professores.');
  }

  const target = Object.values(store.users).find((u) => u.email === email);
  if (!target) {
    throw createHttpError(404, 'Nenhum usuário encontrado com este e-mail.');
  }
  if (target.role !== 'teacher') {
    throw createHttpError(400, 'Apenas contas com perfil de Professor podem ser adicionadas à turma.');
  }

  if (!cls.teacherIds.includes(target.id)) {
    cls.teacherIds.push(target.id);
    await writeStore(store);
  }

  return toClassSummary(cls, store, { includeInviteCode: true });
}

export async function removeTeacherFromClass(classId, requesterId, targetTeacherId) {
  if (!classId || !targetTeacherId) {
    throw createHttpError(400, 'Informe a turma e o professor a remover.');
  }

  const store = await readStore();
  const cls = store.classes[classId];
  if (!cls) {
    throw createHttpError(404, 'Turma não encontrada.');
  }
  if (!cls.teacherIds.includes(requesterId)) {
    throw createHttpError(403, 'Apenas professores da turma podem remover professores.');
  }
  if (!cls.teacherIds.includes(targetTeacherId)) {
    throw createHttpError(404, 'Professor não pertence a esta turma.');
  }
  if (cls.teacherIds.length <= 1) {
    throw createHttpError(400, 'Toda turma precisa ter no mínimo um professor.');
  }

  cls.teacherIds = cls.teacherIds.filter((id) => id !== targetTeacherId);
  await writeStore(store);
  return toClassSummary(cls, store, { includeInviteCode: true });
}

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  // Protege contra CSV formula injection em planilhas
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[";\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function slugifyFilename(name) {
  const slug = String(name || 'turma')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'turma';
}

export async function buildClassCsvReport(classId, requesterUser) {
  if (!requesterUser || requesterUser.role !== 'teacher') {
    throw createHttpError(403, 'Apenas professores podem exportar o relatório da turma.');
  }

  const detail = await getClassDetails(classId, requesterUser);
  const header = [
    'Posicao',
    'Aluno',
    'Email',
    'Fases Concluidas',
    'Total de Fases',
    'Percentual (%)',
    'Estrelas',
    'Maximo de Estrelas',
    'Ultima Fase'
  ];

  const rows = detail.ranking.map((student) => {
    const pct = student.totalLevels > 0
      ? Math.round((student.completedLevels / student.totalLevels) * 100)
      : 0;
    return [
      student.rank,
      student.name,
      student.email,
      student.completedLevels,
      student.totalLevels,
      pct,
      student.totalStars,
      student.maxStars,
      student.lastLevel || '-'
    ].map(escapeCsvCell).join(';');
  });

  const csv = `\uFEFF${[header.join(';'), ...rows].join('\r\n')}\r\n`;
  const filename = `relatorio-${slugifyFilename(detail.name)}.csv`;

  return { filename, csv, className: detail.name };
}
