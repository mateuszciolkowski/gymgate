import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ExerciseService, resolvePrimaryMuscleGroups } from './exercise.service.js';
import { ExerciseRepository } from './exercise.repository.js';

vi.mock('./exercise.repository.js', () => {
  return {
    ExerciseRepository: vi.fn(function () {
      return {
        findAll: vi.fn(),
        findById: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        isUsedByOthers: vi.fn(),
      };
    }),
  };
});

describe('ExerciseService', () => {
  let service: ExerciseService;
  let mockRepo: any;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ExerciseService();
    mockRepo = (service as any).repository;
  });

  describe('getExerciseById', () => {
    it('powinien zwrócić ćwiczenie, gdy zostanie znalezione', async () => {
      const mockExercise = { id: '1', name: 'Deadlift' };
      mockRepo.findById.mockResolvedValue(mockExercise);

      const result = await service.getExerciseById('1');

      expect(result).toEqual(mockExercise);
      expect(mockRepo.findById).toHaveBeenCalledWith('1');
    });

    it('z viewerId: cudze prywatne ćwiczenie jest zgłaszane jako brak, własne i globalne są widoczne', async () => {
      mockRepo.findById.mockResolvedValue({ id: '1', creatorUserId: 'inny' });
      await expect(service.getExerciseById('1', 'ja')).rejects.toThrow('Nie znaleziono ćwiczenia');

      mockRepo.findById.mockResolvedValue({ id: '1', creatorUserId: 'ja' });
      await expect(service.getExerciseById('1', 'ja')).resolves.toMatchObject({ id: '1' });

      mockRepo.findById.mockResolvedValue({ id: '1', creatorUserId: null });
      await expect(service.getExerciseById('1', 'ja')).resolves.toMatchObject({ id: '1' });
    });

    it('powinien rzucić błąd "Nie znaleziono ćwiczenia", gdy nie ma ćwiczenia', async () => {
      mockRepo.findById.mockResolvedValue(null);

      await expect(service.getExerciseById('non-existent'))
        .rejects
        .toThrow('Nie znaleziono ćwiczenia');
    });
  });

  describe('partie wiodące (ADR 017)', () => {
    it('resolvePrimaryMuscleGroups: podzbiór listy, bez duplikatów, inaczej pierwsza partia', () => {
      expect(resolvePrimaryMuscleGroups(['CHEST', 'TRICEPS'])).toEqual(['CHEST']);
      expect(resolvePrimaryMuscleGroups(['BACK', 'GLUTES', 'HAMSTRINGS'], ['GLUTES', 'BACK', 'GLUTES'])).toEqual(['GLUTES', 'BACK']);
      expect(resolvePrimaryMuscleGroups(['CHEST'], ['QUADS'])).toEqual(['CHEST']);
      expect(resolvePrimaryMuscleGroups(['CHEST', 'TRICEPS'], undefined, ['TRICEPS'])).toEqual(['TRICEPS']);
      expect(resolvePrimaryMuscleGroups(['CHEST', 'SHOULDERS'], undefined, ['TRICEPS'])).toEqual(['CHEST']);
    });

    it('createExercise bez partii wiodących zapisuje pierwszą partię', async () => {
      await service.createExercise({ name: 'X', muscleGroups: ['CHEST', 'TRICEPS'] } as never);
      expect(mockRepo.create).toHaveBeenCalledWith(expect.objectContaining({ primaryMuscleGroups: ['CHEST'] }));
    });

    it('updateExercise: nowa lista partii zostawia wiodące, które na niej zostały; sama nazwa nie rusza partii', async () => {
      mockRepo.findById.mockResolvedValue({ id: '1', creatorUserId: 'ja', muscleGroups: ['CHEST', 'TRICEPS'], primaryMuscleGroups: ['CHEST', 'TRICEPS'] });
      await service.updateExercise('1', { muscleGroups: ['TRICEPS', 'SHOULDERS'] } as never, 'ja');
      expect(mockRepo.update).toHaveBeenLastCalledWith('1', expect.objectContaining({ primaryMuscleGroups: ['TRICEPS'] }));
      await service.updateExercise('1', { name: 'Y' } as never, 'ja');
      expect(mockRepo.update).toHaveBeenLastCalledWith('1', { name: 'Y' });
    });
  });
  describe('deleteExercise', () => {
    it('odmawia (409), gdy ćwiczenia używają treningi lub plany innych osób, także adminowi', async () => {
      mockRepo.findById.mockResolvedValue({ id: 'g', creatorUserId: null });
      mockRepo.isUsedByOthers.mockResolvedValue(true);
      await expect(service.deleteExercise('g', 'admin', true)).rejects.toMatchObject({ status: 409 });
      expect(mockRepo.delete).not.toHaveBeenCalled();
    });

    it('usuwa własne ćwiczenie, którego nikt inny nie używa', async () => {
      mockRepo.findById.mockResolvedValue({ id: 'm', creatorUserId: 'ja' });
      mockRepo.isUsedByOthers.mockResolvedValue(false);
      await service.deleteExercise('m', 'ja');
      expect(mockRepo.isUsedByOthers).toHaveBeenCalledWith('m', 'ja');
      expect(mockRepo.delete).toHaveBeenCalledWith('m');
    });
  });
});
