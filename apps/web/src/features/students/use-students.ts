import { type ImportStudentsBody, routes, type StudentFields } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

/** Classes and the roster. Any change refreshes both. */

export function useClasses(schoolId: string) {
  return useQuery({
    queryKey: ['classes', schoolId],
    queryFn: ({ signal }) => api(routes.classes, { params: { schoolId }, signal }),
  });
}

export function useRoster(schoolId: string, classId: string | null, q: string) {
  return useQuery({
    queryKey: ['roster', schoolId, classId, q],
    queryFn: ({ signal }) =>
      api(routes.students, {
        params: { schoolId },
        query: { classId: classId ?? undefined, q: q || undefined },
        signal,
      }),
    placeholderData: (previous) => previous,
  });
}

function useRosterChange<V, R>(schoolId: string, call: (v: V) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['classes', schoolId] });
      void client.invalidateQueries({ queryKey: ['roster', schoolId] });
    },
  });
}

export const useCreateClass = (schoolId: string) =>
  useRosterChange(schoolId, (name: string) =>
    api(routes.createClass, { params: { schoolId }, body: { name } }),
  );

export const useRenameClass = (schoolId: string) =>
  useRosterChange(schoolId, (v: { classId: string; name: string }) =>
    api(routes.renameClass, { params: { schoolId, classId: v.classId }, body: { name: v.name } }),
  );

export const useNewClassCode = (schoolId: string) =>
  useRosterChange(schoolId, (classId: string) =>
    api(routes.newClassCode, { params: { schoolId, classId } }),
  );

export const useDeleteClass = (schoolId: string) =>
  useRosterChange(schoolId, (classId: string) =>
    api(routes.deleteClass, { params: { schoolId, classId } }),
  );

export const useAddStudent = (schoolId: string) =>
  useRosterChange(schoolId, (body: StudentFields) =>
    api(routes.addStudent, { params: { schoolId }, body }),
  );

export const useUpdateStudent = (schoolId: string) =>
  useRosterChange(schoolId, (v: { studentId: string; body: StudentFields }) =>
    api(routes.updateStudent, { params: { schoolId, studentId: v.studentId }, body: v.body }),
  );

export const useDeleteStudent = (schoolId: string) =>
  useRosterChange(schoolId, (studentId: string) =>
    api(routes.deleteStudent, { params: { schoolId, studentId } }),
  );

export const useImportStudents = (schoolId: string) =>
  useRosterChange(schoolId, (body: z.input<typeof ImportStudentsBody>) =>
    api(routes.importStudents, { params: { schoolId }, body }),
  );
