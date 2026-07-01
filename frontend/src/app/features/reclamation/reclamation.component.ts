import { Component, OnInit, Input, OnChanges, SimpleChanges } from '@angular/core';
import { ClaimService } from '../../core/services/claim.service';
import { AuthService } from '../../core/services/auth.service';

type ClaimView = 'list' | 'new' | 'detail';

@Component({
  selector: 'app-reclamation',
  templateUrl: './reclamation.component.html',
  styleUrls: ['./reclamation.component.css']
})
export class ReclamationComponent implements OnInit, OnChanges {
  /** Si passé en entrée, force l'affichage (pour intégration dans d'autres composants) */
  @Input() forceView: ClaimView | null = null;

  // ─── Vue active ────────────────────────────────────────────────────────────
  currentView: ClaimView = 'list';

  // ─── Données ───────────────────────────────────────────────────────────────
  claims: any[]      = [];
  allClaims: any[]   = [];
  stats: any         = null;
  selectedClaim: any = null;

  // ─── Formulaire nouvelle réclamation ───────────────────────────────────────
  formCategory    = '';
  formSubject     = '';
  formDescription = '';
  formPriority    = 'medium';
  formFiles: File[] = [];
  formFilePreviews: string[] = [];

  // ─── Messagerie ────────────────────────────────────────────────────────────
  newMessage = '';

  // ─── Admin : résolution ────────────────────────────────────────────────────
  resolutionText = '';

  // ─── Admin : note de satisfaction ─────────────────────────────────────────
  ratingValue   = 5;
  ratingComment = '';

  // ─── Filtres ───────────────────────────────────────────────────────────────
  filterStatus   = '';
  filterPriority = '';
  searchText     = '';

  // ─── Pagination ────────────────────────────────────────────────────────────
  currentPage = 1;
  totalPages  = 1;
  totalClaims = 0;

  // ─── UI ────────────────────────────────────────────────────────────────────
  isLoading    = false;
  toastMessage: string | null = null;
  toastType: 'success' | 'error' = 'success';

  // ─── Constantes UI ────────────────────────────────────────────────────────
  categories = [
    { value: 'payment',           label: '💳 Paiement' },
    { value: 'reservation',       label: '📋 Réservation' },
    { value: 'parking_condition', label: '🅿️ État du parking' },
    { value: 'security',          label: '🔒 Sécurité' },
    { value: 'staff',             label: '👤 Personnel' },
    { value: 'technical',         label: '⚙️ Technique' },
    { value: 'other',             label: '📝 Autre' }
  ];

  priorities = [
    { value: 'low',    label: '🟢 Faible',  badge: 'badge-low' },
    { value: 'medium', label: '🟡 Moyenne', badge: 'badge-medium' },
    { value: 'high',   label: '🟠 Haute',   badge: 'badge-high' },
    { value: 'urgent', label: '🔴 Urgente', badge: 'badge-urgent' }
  ];

  statusLabels: Record<string, string> = {
    open:        '🔵 Ouverte',
    in_progress: '🟡 En cours',
    resolved:    '✅ Résolue',
    rejected:    '❌ Rejetée',
    closed:      '⚫ Fermée'
  };

  get isAdmin(): boolean {
    return this.authService.currentUserValue?.role === 'super_admin';
  }

  get currentUser(): any {
    return this.authService.currentUserValue;
  }

  constructor(
    private claimService: ClaimService,
    public  authService:  AuthService
  ) {}

  ngOnInit(): void {
    this.loadClaims();
    if (this.isAdmin) {
      this.loadStats();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['forceView']?.currentValue) {
      this.currentView = changes['forceView'].currentValue;
    }
  }

  showToast(msg: string, type: 'success' | 'error' = 'success'): void {
    this.toastMessage = msg;
    this.toastType    = type;
    setTimeout(() => this.toastMessage = null, 4000);
  }

  // ─── Chargement ────────────────────────────────────────────────────────────

  loadClaims(): void {
    this.isLoading = true;

    if (this.isAdmin) {
      this.claimService.getAllClaims({
        status:   this.filterStatus   || undefined,
        priority: this.filterPriority || undefined,
        search:   this.searchText     || undefined,
        page:     this.currentPage,
        limit:    10
      }).subscribe({
        next: (res) => {
          this.isLoading   = false;
          this.allClaims   = res.data || [];
          this.totalPages  = res.pagination?.pages || 1;
          this.totalClaims = res.pagination?.total || 0;
        },
        error: () => { this.isLoading = false; this.showToast('Erreur chargement réclamations.', 'error'); }
      });
    } else {
      this.claimService.getMyClaims({
        status:   this.filterStatus   || undefined,
        priority: this.filterPriority || undefined,
        page:     this.currentPage,
        limit:    10
      }).subscribe({
        next: (res) => {
          this.isLoading   = false;
          this.claims      = res.data || [];
          this.totalPages  = res.pagination?.pages || 1;
          this.totalClaims = res.pagination?.total || 0;
        },
        error: () => { this.isLoading = false; this.showToast('Erreur chargement réclamations.', 'error'); }
      });
    }
  }

  loadStats(): void {
    this.claimService.getClaimStats().subscribe({
      next: (res) => this.stats = res.data,
      error: () => {}
    });
  }

  // ─── Navigation ────────────────────────────────────────────────────────────

  showList(): void {
    this.currentView  = 'list';
    this.selectedClaim = null;
    this.loadClaims();
    if (this.isAdmin) this.loadStats();
  }

  showNew(): void {
    if (this.isAdmin) return; // Les admins ne peuvent pas soumettre de réclamation
    this.currentView    = 'new';
    this.formCategory   = '';
    this.formSubject    = '';
    this.formDescription = '';
    this.formPriority   = 'medium';
    this.formFiles      = [];
    this.formFilePreviews = [];
  }

  openDetail(claim: any): void {
    this.isLoading = true;
    this.claimService.getClaimById(claim._id).subscribe({
      next: (res) => {
        this.isLoading    = false;
        this.selectedClaim = res.data;
        this.currentView  = 'detail';
        this.newMessage   = '';
        this.resolutionText = res.data.resolution || '';
      },
      error: () => { this.isLoading = false; this.showToast('Erreur chargement réclamation.', 'error'); }
    });
  }

  // ─── Formulaire nouvelle réclamation ───────────────────────────────────────

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;

    const newFiles = Array.from(input.files);
    if (this.formFiles.length + newFiles.length > 5) {
      this.showToast('Maximum 5 photos autorisées.', 'error');
      return;
    }

    newFiles.forEach(file => {
      if (file.size > 5 * 1024 * 1024) {
        this.showToast(`Fichier ${file.name} trop grand (max 5 Mo).`, 'error');
        return;
      }
      this.formFiles.push(file);
      const reader = new FileReader();
      reader.onload = (e) => this.formFilePreviews.push(e.target?.result as string);
      reader.readAsDataURL(file);
    });
  }

  removeFile(index: number): void {
    this.formFiles.splice(index, 1);
    this.formFilePreviews.splice(index, 1);
  }

  onSubmitClaim(event: Event): void {
    event.preventDefault();
    if (!this.formCategory || !this.formSubject.trim() || !this.formDescription.trim()) {
      this.showToast('Veuillez remplir tous les champs obligatoires.', 'error');
      return;
    }

    this.isLoading = true;
    this.claimService.createClaim({
      category:    this.formCategory,
      subject:     this.formSubject.trim(),
      description: this.formDescription.trim(),
      priority:    this.formPriority,
      attachments: this.formFiles
    }).subscribe({
      next: () => {
        this.isLoading = false;
        this.showToast('Réclamation soumise avec succès !');
        this.showList();
      },
      error: (err) => {
        this.isLoading = false;
        this.showToast(err.error?.errors?.[0]?.msg || err.error?.message || 'Erreur lors de la soumission.', 'error');
      }
    });
  }

  // ─── Messagerie ────────────────────────────────────────────────────────────

  sendMessage(): void {
    if (!this.newMessage.trim() || !this.selectedClaim) return;

    this.isLoading = true;
    this.claimService.addMessage(this.selectedClaim._id, this.newMessage.trim()).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.selectedClaim.messages.push(res.data);
        this.newMessage = '';
        // Si un admin répond, le statut passe in_progress
        if (this.isAdmin && this.selectedClaim.status === 'open') {
          this.selectedClaim.status = 'in_progress';
        }
      },
      error: () => { this.isLoading = false; this.showToast('Erreur envoi message.', 'error'); }
    });
  }

  // ─── Actions Admin ─────────────────────────────────────────────────────────

  submitResolution(): void {
    if (!this.resolutionText.trim() || !this.selectedClaim) return;

    this.isLoading = true;
    this.claimService.resolveClaim(this.selectedClaim._id, this.resolutionText.trim()).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.selectedClaim = res.data;
        this.showToast('Réclamation résolue avec succès !');
      },
      error: (err) => { this.isLoading = false; this.showToast(err.error?.message || 'Erreur.', 'error'); }
    });
  }

  updateStatus(status: string): void {
    if (!this.selectedClaim) return;
    this.isLoading = true;
    this.claimService.updateStatus(this.selectedClaim._id, status).subscribe({
      next: (res) => {
        this.isLoading     = false;
        this.selectedClaim = res.data;
        this.showToast('Statut mis à jour.');
      },
      error: () => { this.isLoading = false; this.showToast('Erreur mise à jour statut.', 'error'); }
    });
  }

  // ─── Notation client ──────────────────────────────────────────────────────

  submitRating(): void {
    if (!this.selectedClaim) return;
    this.isLoading = true;
    this.claimService.rateClaim(this.selectedClaim._id, this.ratingValue, this.ratingComment).subscribe({
      next: (res) => {
        this.isLoading     = false;
        this.selectedClaim = res.data;
        this.showToast('Merci pour votre évaluation !');
      },
      error: (err) => { this.isLoading = false; this.showToast(err.error?.message || 'Erreur.', 'error'); }
    });
  }

  // ─── Pagination & Filtres ─────────────────────────────────────────────────

  applyFilters(): void {
    this.currentPage = 1;
    this.loadClaims();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadClaims();
  }

  // ─── Helpers UI ───────────────────────────────────────────────────────────

  getStatusClass(status: string): string {
    const map: Record<string, string> = {
      open:        'status-open',
      in_progress: 'status-progress',
      resolved:    'status-resolved',
      rejected:    'status-rejected',
      closed:      'status-closed'
    };
    return map[status] || '';
  }

  getPriorityClass(priority: string): string {
    const map: Record<string, string> = {
      low:    'priority-low',
      medium: 'priority-medium',
      high:   'priority-high',
      urgent: 'priority-urgent'
    };
    return map[priority] || '';
  }

  getCategoryLabel(value: string): string {
    return this.categories.find(c => c.value === value)?.label || value;
  }

  getSlaLabel(claim: any): string {
    if (!claim.slaDeadline) return '';
    const hrs = (new Date(claim.slaDeadline).getTime() - Date.now()) / (1000 * 3600);
    if (hrs < 0) return '⚠️ SLA dépassé';
    if (hrs < 1) return `⏱️ ${Math.round(hrs * 60)} min restantes`;
    return `⏱️ ${hrs.toFixed(1)}h restantes`;
  }

  isMyMessage(msg: any): boolean {
    return msg.authorId === this.currentUser?._id ||
           (msg.authorId?._id ?? msg.authorId) === this.currentUser?._id;
  }

  getDisplayClaims(): any[] {
    return this.isAdmin ? this.allClaims : this.claims;
  }
}
