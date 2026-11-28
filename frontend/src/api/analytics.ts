import apiClient from './client';
import { AnalyticsSummary, TrendData, SlaReport } from '../types';

export const getSummary = async (): Promise<AnalyticsSummary> => {
  const response = await apiClient.get<AnalyticsSummary>('/analytics/summary');
  return response.data;
};

export const getTrends = async (): Promise<TrendData[]> => {
  const response = await apiClient.get<TrendData[]>('/analytics/trends');
  return response.data;
};

export const getSlaReport = async (): Promise<SlaReport> => {
  const response = await apiClient.get<SlaReport>('/analytics/sla');
  return response.data;
};
