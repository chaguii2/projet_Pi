import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ClaimService {
  private apiUrl = `${environment.apiUrl}/claims`;

  constructor(private http: HttpClient) {}

  /** Soumettre une nouvelle réclamation (avec photos via FormData) */
  createClaim(data: {
    category: string;
    subject: string;
    description: string;
    priority?: string;
    attachments?: File[];
  }): Observable<any> {
    const formData = new FormData();
    formData.append('category',    data.category);
    formData.append('subject',     data.subject);
    formData.append('description', data.description);
    if (data.priority) formData.append('priority', data.priority);
    (data.attachments || []).forEach(file => formData.append('attachments', file));
    return this.http.post<any>(this.apiUrl, formData);
  }

  /** Réclamations du user connecté */
  getMyClaims(params?: { status?: string; priority?: string; page?: number; limit?: number }): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') httpParams = httpParams.set(k, String(v));
      });
    }
    return this.http.get<any>(this.apiUrl, { params: httpParams });
  }

  /** Toutes les réclamations (admin) */
  getAllClaims(params?: {
    status?: string; priority?: string; category?: string;
    page?: number; limit?: number; search?: string;
  }): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') httpParams = httpParams.set(k, String(v));
      });
    }
    return this.http.get<any>(`${this.apiUrl}/all`, { params: httpParams });
  }

  /** Statistiques (admin) */
  getClaimStats(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/stats`);
  }

  /** Détail d'une réclamation */
  getClaimById(id: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${id}`);
  }

  /** Changer le statut */
  updateStatus(id: string, status: string): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/${id}/status`, { status });
  }

  /** Ajouter un message dans le fil */
  addMessage(id: string, content: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${id}/messages`, { content });
  }

  /** Affecter à un gestionnaire (admin) */
  assignClaim(id: string, assignedTo: string): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/${id}/assign`, { assignedTo });
  }

  /** Résoudre une réclamation (admin) */
  resolveClaim(id: string, resolution: string): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/${id}/resolve`, { resolution });
  }

  /** Noter la résolution (client) */
  rateClaim(id: string, rating: number, ratingComment?: string): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/${id}/rate`, { rating, ratingComment });
  }
}
