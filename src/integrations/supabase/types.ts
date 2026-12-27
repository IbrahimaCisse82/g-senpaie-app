export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      abonnements: {
        Row: {
          echeance: string | null
          entreprise_id: string
          essai_fin: string | null
          notes: string
          plan_id: string | null
          statut: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          echeance?: string | null
          entreprise_id: string
          essai_fin?: string | null
          notes?: string
          plan_id?: string | null
          statut?: string
          updated_at?: string
        }
        Update: {
          echeance?: string | null
          entreprise_id?: string
          essai_fin?: string | null
          notes?: string
          plan_id?: string | null
          statut?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "abonnements_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: true
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abonnements_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          jour: string
          n: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          jour?: string
          n?: number
          user_id: string
        }
        Update: {
          jour?: string
          n?: number
          user_id?: string
        }
        Relationships: []
      }
      annonces: {
        Row: {
          active: boolean
          created_at: string
          debut: string
          fin: string | null
          id: string
          message: string
          niveau: string
          titre: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          debut?: string
          fin?: string | null
          id?: string
          message?: string
          niveau?: string
          titre: string
        }
        Update: {
          active?: boolean
          created_at?: string
          debut?: string
          fin?: string | null
          id?: string
          message?: string
          niveau?: string
          titre?: string
        }
        Relationships: []
      }
      attestations_log: {
        Row: {
          created_at: string
          entreprise_id: string | null
          id: string
          matricule: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entreprise_id?: string | null
          id?: string
          matricule: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          entreprise_id?: string | null
          id?: string
          matricule?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attestations_log_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          apres: Json | null
          avant: Json | null
          created_at: string
          entreprise_id: string
          id: number
          row_id: string | null
          table_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          apres?: Json | null
          avant?: Json | null
          created_at?: string
          entreprise_id: string
          id?: never
          row_id?: string | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          action?: string
          apres?: Json | null
          avant?: Json | null
          created_at?: string
          entreprise_id?: string
          id?: never
          row_id?: string | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      avances_pret: {
        Row: {
          created_at: string
          date_octroi: string
          employee_id: string
          entreprise_id: string
          id: string
          montant: number
          motif: string | null
          nb_mensualites: number
          statut: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_octroi?: string
          employee_id: string
          entreprise_id: string
          id?: string
          montant: number
          motif?: string | null
          nb_mensualites?: number
          statut?: string
          type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_octroi?: string
          employee_id?: string
          entreprise_id?: string
          id?: string
          montant?: number
          motif?: string | null
          nb_mensualites?: number
          statut?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avances_pret_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avances_pret_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      backoffice_audit: {
        Row: {
          action: string
          admin_email: string | null
          admin_id: string | null
          at: string
          cible: string | null
          details: NonNullable<Json>
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_email?: string | null
          admin_id?: string | null
          at?: string
          cible?: string | null
          details?: NonNullable<Json>
          id?: number
        }
        Update: {
          action?: string
          admin_email?: string | null
          admin_id?: string | null
          at?: string
          cible?: string | null
          details?: NonNullable<Json>
          id?: number
        }
        Relationships: []
      }
      bulletins_mois: {
        Row: {
          annee: number
          brut: number
          created_at: string
          data: NonNullable<Json>
          email: string | null
          entreprise_id: string
          envoye_at: string | null
          erreur: string | null
          id: string
          matricule: string
          mois: number
          net: number
          nom_complet: string
          origine: string
          statut_envoi: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annee: number
          brut?: number
          created_at?: string
          data?: NonNullable<Json>
          email?: string | null
          entreprise_id: string
          envoye_at?: string | null
          erreur?: string | null
          id?: string
          matricule: string
          mois: number
          net?: number
          nom_complet: string
          origine?: string
          statut_envoi?: string
          updated_at?: string
        }
        Update: {
          annee?: number
          brut?: number
          created_at?: string
          data?: NonNullable<Json>
          email?: string | null
          entreprise_id?: string
          envoye_at?: string | null
          erreur?: string | null
          id?: string
          matricule?: string
          mois?: number
          net?: number
          nom_complet?: string
          origine?: string
          statut_envoi?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bulletins_mois_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      conges: {
        Row: {
          created_at: string
          date_debut: string
          date_fin: string
          entreprise_id: string | null
          id: string
          jours: number
          matricule: string
          motif: string | null
          statut: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_debut: string
          date_fin: string
          entreprise_id?: string | null
          id?: string
          jours?: number
          matricule: string
          motif?: string | null
          statut?: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date_debut?: string
          date_fin?: string
          entreprise_id?: string | null
          id?: string
          jours?: number
          matricule?: string
          motif?: string | null
          statut?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conges_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      contrats: {
        Row: {
          clauses_particulieres: string | null
          created_at: string
          date_debut: string
          date_fin: string | null
          date_signature: string | null
          diplome: string
          entreprise_id: string | null
          genere_le: string | null
          horaires: string
          id: string
          lieu_signature: string
          lieu_travail: string | null
          matricule: string
          mission: string
          motif: string
          periode_essai_mois: number | null
          remuneration: number | null
          teletravail: boolean
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clauses_particulieres?: string | null
          created_at?: string
          date_debut: string
          date_fin?: string | null
          date_signature?: string | null
          diplome?: string
          entreprise_id?: string | null
          genere_le?: string | null
          horaires?: string
          id?: string
          lieu_signature?: string
          lieu_travail?: string | null
          matricule: string
          mission?: string
          motif?: string
          periode_essai_mois?: number | null
          remuneration?: number | null
          teletravail?: boolean
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          clauses_particulieres?: string | null
          created_at?: string
          date_debut?: string
          date_fin?: string | null
          date_signature?: string | null
          diplome?: string
          entreprise_id?: string | null
          genere_le?: string | null
          horaires?: string
          id?: string
          lieu_signature?: string
          lieu_travail?: string | null
          matricule?: string
          mission?: string
          motif?: string
          periode_essai_mois?: number | null
          remuneration?: number | null
          teletravail?: boolean
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contrats_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      convention_categories: {
        Row: {
          code: string
          convention_id: string
          created_at: string
          entreprise_id: string | null
          id: string
          libelle: string
          salaire_minima: number | null
          statut: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          convention_id: string
          created_at?: string
          entreprise_id?: string | null
          id?: string
          libelle: string
          salaire_minima?: number | null
          statut?: string | null
        }
        Update: {
          code?: string
          convention_id?: string
          created_at?: string
          entreprise_id?: string | null
          id?: string
          libelle?: string
          salaire_minima?: number | null
          statut?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "convention_categories_convention_id_fkey"
            columns: ["convention_id"]
            isOneToOne: false
            referencedRelation: "conventions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "convention_categories_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      conventions: {
        Row: {
          created_at: string
          date_signature: string | null
          description: string | null
          entreprise_id: string | null
          id: string
          nom: string
          secteur: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_signature?: string | null
          description?: string | null
          entreprise_id?: string | null
          id?: string
          nom: string
          secteur?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date_signature?: string | null
          description?: string | null
          entreprise_id?: string | null
          id?: string
          nom?: string
          secteur?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conventions_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      conventions_officielles: {
        Row: {
          data: NonNullable<Json>
          date_effet: string | null
          id: number
          reference: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          date_effet?: string | null
          id?: number
          reference?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          data?: NonNullable<Json>
          date_effet?: string | null
          id?: number
          reference?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      demo_reset: {
        Row: {
          derniere_at: string
          id: boolean
        }
        ComputedFields: never
        Insert: {
          derniere_at?: string
          id?: boolean
        }
        Update: {
          derniere_at?: string
          id?: boolean
        }
        Relationships: []
      }
      echeances_avance: {
        Row: {
          annee: number
          avance_id: string
          created_at: string
          entreprise_id: string
          id: string
          mois: number
          montant: number
          statut: string
        }
        ComputedFields: never
        Insert: {
          annee: number
          avance_id: string
          created_at?: string
          entreprise_id: string
          id?: string
          mois: number
          montant: number
          statut?: string
        }
        Update: {
          annee?: number
          avance_id?: string
          created_at?: string
          entreprise_id?: string
          id?: string
          mois?: number
          montant?: number
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "echeances_avance_avance_id_fkey"
            columns: ["avance_id"]
            isOneToOne: false
            referencedRelation: "avances_pret"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "echeances_avance_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          adresse: string | null
          archived_at: string | null
          archived_by: string | null
          auth_user_id: string | null
          avance_caisse: number
          avance_financiere: number
          avance_tabaski: number
          banque: string | null
          categorie: string | null
          conjoint_sans_revenu: boolean
          contrat: string | null
          convention: string | null
          created_at: string
          date_entree: string
          date_naissance: string | null
          date_sortie: string | null
          email: string
          enfants: number
          entreprise_id: string | null
          femmes: number
          filiation_mere: string
          filiation_pere: string
          fonction: string
          frais_medicaux: number
          gratification: number
          heures_abs_maladie: number
          heures_absence: number
          hs115: number
          hs140: number
          hs160: number
          hs200: number
          id: string
          ind_kilometrique: number
          lieu_naissance: string | null
          matricule: string
          mode_paiement: string
          motif_sortie: string | null
          nationalite: string | null
          nb_paniers: number
          nom: string
          numero_cni: string
          prenom: string
          regul_ir: number
          residence: string
          ret_cooperative: number
          rib: string | null
          salaire_base: number
          sexe: string
          situation_famille: string | null
          statut: string | null
          sursalaire: number
          taux_maladie: number
          telephone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adresse?: string | null
          archived_at?: string | null
          archived_by?: string | null
          auth_user_id?: string | null
          avance_caisse?: number
          avance_financiere?: number
          avance_tabaski?: number
          banque?: string | null
          categorie?: string | null
          conjoint_sans_revenu?: boolean
          contrat?: string | null
          convention?: string | null
          created_at?: string
          date_entree: string
          date_naissance?: string | null
          date_sortie?: string | null
          email?: string
          enfants?: number
          entreprise_id?: string | null
          femmes?: number
          filiation_mere?: string
          filiation_pere?: string
          fonction?: string
          frais_medicaux?: number
          gratification?: number
          heures_abs_maladie?: number
          heures_absence?: number
          hs115?: number
          hs140?: number
          hs160?: number
          hs200?: number
          id?: string
          ind_kilometrique?: number
          lieu_naissance?: string | null
          matricule: string
          mode_paiement?: string
          motif_sortie?: string | null
          nationalite?: string | null
          nb_paniers?: number
          nom: string
          numero_cni?: string
          prenom: string
          regul_ir?: number
          residence?: string
          ret_cooperative?: number
          rib?: string | null
          salaire_base?: number
          sexe?: string
          situation_famille?: string | null
          statut?: string | null
          sursalaire?: number
          taux_maladie?: number
          telephone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          adresse?: string | null
          archived_at?: string | null
          archived_by?: string | null
          auth_user_id?: string | null
          avance_caisse?: number
          avance_financiere?: number
          avance_tabaski?: number
          banque?: string | null
          categorie?: string | null
          conjoint_sans_revenu?: boolean
          contrat?: string | null
          convention?: string | null
          created_at?: string
          date_entree?: string
          date_naissance?: string | null
          date_sortie?: string | null
          email?: string
          enfants?: number
          entreprise_id?: string | null
          femmes?: number
          filiation_mere?: string
          filiation_pere?: string
          fonction?: string
          frais_medicaux?: number
          gratification?: number
          heures_abs_maladie?: number
          heures_absence?: number
          hs115?: number
          hs140?: number
          hs160?: number
          hs200?: number
          id?: string
          ind_kilometrique?: number
          lieu_naissance?: string | null
          matricule?: string
          mode_paiement?: string
          motif_sortie?: string | null
          nationalite?: string | null
          nb_paniers?: number
          nom?: string
          numero_cni?: string
          prenom?: string
          regul_ir?: number
          residence?: string
          ret_cooperative?: number
          rib?: string | null
          salaire_base?: number
          sexe?: string
          situation_famille?: string | null
          statut?: string | null
          sursalaire?: number
          taux_maladie?: number
          telephone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employees_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      entreprise_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          entreprise_id: string
          expires_at: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          entreprise_id: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          token?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          entreprise_id?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "entreprise_invitations_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      entreprise_members: {
        Row: {
          created_at: string
          entreprise_id: string
          id: string
          invited_by: string | null
          joined_at: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entreprise_id: string
          id?: string
          invited_by?: string | null
          joined_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          entreprise_id?: string
          id?: string
          invited_by?: string | null
          joined_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entreprise_members_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      entreprises: {
        Row: {
          adresse: string | null
          bulletin_template: string
          capital: string
          convention_collective: string
          created_at: string
          email: string | null
          forme_juridique: string
          id: string
          logo: string | null
          ninea: string | null
          nom: string
          rccm: string | null
          representant_nom: string
          representant_qualite: string
          secteur_activite: string
          suspendue: boolean
          suspendue_le: string | null
          suspendue_motif: string | null
          telephone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adresse?: string | null
          bulletin_template?: string
          capital?: string
          convention_collective?: string
          created_at?: string
          email?: string | null
          forme_juridique?: string
          id?: string
          logo?: string | null
          ninea?: string | null
          nom?: string
          rccm?: string | null
          representant_nom?: string
          representant_qualite?: string
          secteur_activite?: string
          suspendue?: boolean
          suspendue_le?: string | null
          suspendue_motif?: string | null
          telephone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          adresse?: string | null
          bulletin_template?: string
          capital?: string
          convention_collective?: string
          created_at?: string
          email?: string | null
          forme_juridique?: string
          id?: string
          logo?: string | null
          ninea?: string | null
          nom?: string
          rccm?: string | null
          representant_nom?: string
          representant_qualite?: string
          secteur_activite?: string
          suspendue?: boolean
          suspendue_le?: string | null
          suspendue_motif?: string | null
          telephone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      paiements: {
        Row: {
          created_at: string
          date_paiement: string
          entreprise_id: string
          id: number
          mode: string
          montant: number
          note: string
          reference: string
          saisi_par: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_paiement?: string
          entreprise_id: string
          id?: number
          mode?: string
          montant: number
          note?: string
          reference?: string
          saisi_par?: string | null
        }
        Update: {
          created_at?: string
          date_paiement?: string
          entreprise_id?: string
          id?: number
          mode?: string
          montant?: number
          note?: string
          reference?: string
          saisi_par?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "paiements_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_history: {
        Row: {
          annee: number
          created_at: string
          data: NonNullable<Json>
          entreprise_id: string | null
          id: string
          jours_absence: number | null
          mois: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          annee: number
          created_at?: string
          data?: NonNullable<Json>
          entreprise_id?: string | null
          id?: string
          jours_absence?: number | null
          mois: number
          updated_at?: string
          user_id: string
        }
        Update: {
          annee?: number
          created_at?: string
          data?: NonNullable<Json>
          entreprise_id?: string | null
          id?: string
          jours_absence?: number | null
          mois?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_history_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_params: {
        Row: {
          created_at: string
          entreprise_id: string | null
          id: string
          params: NonNullable<Json>
          suivre_conventions_officielles: boolean
          suivre_taux_officiels: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entreprise_id?: string | null
          id?: string
          params?: NonNullable<Json>
          suivre_conventions_officielles?: boolean
          suivre_taux_officiels?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          entreprise_id?: string | null
          id?: string
          params?: NonNullable<Json>
          suivre_conventions_officielles?: boolean
          suivre_taux_officiels?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_params_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprises"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          actif: boolean
          created_at: string
          id: string
          max_salaries: number | null
          nom: string
          prix_mensuel: number | null
        }
        ComputedFields: never
        Insert: {
          actif?: boolean
          created_at?: string
          id: string
          max_salaries?: number | null
          nom: string
          prix_mensuel?: number | null
        }
        Update: {
          actif?: boolean
          created_at?: string
          id?: string
          max_salaries?: number | null
          nom?: string
          prix_mensuel?: number | null
        }
        Relationships: []
      }
      platform_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      taux_officiels: {
        Row: {
          date_effet: string | null
          id: number
          params: NonNullable<Json>
          reference: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          date_effet?: string | null
          id?: number
          params?: NonNullable<Json>
          reference?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          date_effet?: string | null
          id?: number
          params?: NonNullable<Json>
          reference?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      taux_officiels_historique: {
        Row: {
          admin_email: string | null
          at: string
          date_effet: string | null
          id: number
          params: NonNullable<Json>
          reference: string
        }
        ComputedFields: never
        Insert: {
          admin_email?: string | null
          at?: string
          date_effet?: string | null
          id?: number
          params: NonNullable<Json>
          reference?: string
        }
        Update: {
          admin_email?: string | null
          at?: string
          date_effet?: string | null
          id?: number
          params?: NonNullable<Json>
          reference?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      backoffice_add_paiement: {
        Args: {
          _date: string
          _entreprise: string
          _mode: string
          _montant: number
          _note?: string
          _reference: string
        }
        Returns: undefined
      }
      backoffice_annonce_save: {
        Args: {
          _active: boolean
          _debut: string
          _fin: string
          _id: string
          _message: string
          _niveau: string
          _titre: string
        }
        Returns: string
      }
      backoffice_apercu: { Args: Record<PropertyKey, never>; Returns: Json }
      backoffice_apercu_conventions: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      backoffice_entreprises: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          derniere_activite: string
          echeance: string
          essai_fin: string
          id: string
          nb_bulletins: number
          nb_membres: number
          nb_salaries: number
          nom: string
          notes: string
          plan_id: string
          proprietaire: string
          statut_abonnement: string
          suit_taux_officiels: boolean
          suspendue: boolean
          suspendue_motif: string
          total_paye: number
        }[]
      }
      backoffice_log: {
        Args: { _action: string; _cible: string; _details: Json }
        Returns: undefined
      }
      backoffice_plan_save: {
        Args: {
          _actif: boolean
          _id: string
          _max_salaries: number
          _nom: string
          _prix: number
        }
        Returns: undefined
      }
      backoffice_set_abonnement: {
        Args: {
          _echeance: string
          _entreprise: string
          _essai_fin: string
          _notes?: string
          _plan: string
          _statut: string
        }
        Returns: undefined
      }
      backoffice_set_admin: {
        Args: { _actif: boolean; _email: string }
        Returns: undefined
      }
      backoffice_set_suspension: {
        Args: { _entreprise: string; _motif?: string; _suspendue: boolean }
        Returns: undefined
      }
      backoffice_utilisateurs: {
        Args: { _q?: string }
        Returns: {
          admin_plateforme: boolean
          created_at: string
          derniere_connexion: string
          email: string
          id: string
          nb_entreprises: number
        }[]
      }
      consommer_quota_ia: { Args: { p_max?: number }; Returns: boolean }
      current_entreprise_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      entreprise_suspendue: { Args: { _id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_member_any: {
        Args: {
          _entreprise_id: string
          _roles: Database["public"]["Enums"]["app_role"][]
        }
        Returns: boolean
      }
      is_member_of: {
        Args: {
          _entreprise_id: string
          _role?: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      is_own_avance: { Args: { _avance_id: string }; Returns: boolean }
      is_own_employee: { Args: { _employee_id: string }; Returns: boolean }
      is_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      mfa_satisfait: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_matricule: { Args: { _entreprise_id: string }; Returns: string }
      reinitialiser_compte_demo: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      statut_suspension: { Args: Record<PropertyKey, never>; Returns: Json }
      supprimer_donnees_demo: {
        Args: { p_entreprise: string }
        Returns: number
      }
    }
    Enums: {
      app_role: "admin" | "drh" | "comptable" | "manager" | "employe"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "drh", "comptable", "manager", "employe"],
    },
  },
} as const
