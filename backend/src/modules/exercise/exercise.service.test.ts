import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ExerciseService } from './exercise.service.js';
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
});