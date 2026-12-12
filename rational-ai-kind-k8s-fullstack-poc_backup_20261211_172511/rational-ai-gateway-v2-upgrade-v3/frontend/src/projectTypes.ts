export interface ProjectRequirement {
  id?: string;
  title?: string;
  description?: string;
  type?: string;
  priority?: string;
  status?: string;
  acceptance_criteria?: string[];
  depends_on?: string[];
}

export interface ProjectMember {
  id?: string;
  name?: string;
  role?: string;
  email?: string;
  skills?: string[];
  availability?: number;
}

export interface ProjectTask {
  id?: string;
  title?: string;
  description?: string;
  component?: string;
  status?: string;
  priority?: string;
  estimated_hours?: number;
  assigned_to?: string;
}

export interface ArchitectureComponent {
  id?: string;
  name?: string;
  type?: string;
  description?: string;
  technology?: string;
  dependencies?: string[];
}

export interface ArchitectureDiagram {
  id?: string;
  title?: string;
  type?: string;
  description?: string;
  mermaid_code?: string;
}

export interface ProjectData {
  name: string;
  description: string;
  version?: string;
  created_at?: string;
  updated_at?: string;
  requirements?: {
    requirements?: ProjectRequirement[];
    use_cases?: Array<Record<string, unknown>>;
    stakeholder_notes?: string;
    ai_summary?: string;
    status?: string;
  };
  roles?: {
    members?: ProjectMember[];
    raci_matrix?: Record<string, Record<string, string>>;
    ai_recommendations?: string;
  };
  architecture?: {
    components?: ArchitectureComponent[];
    diagrams?: ArchitectureDiagram[];
    decisions?: Array<Record<string, unknown>>;
    tech_stack?: Record<string, string>;
    ai_analysis?: string;
  };
  development?: {
    tasks?: ProjectTask[];
    modules?: Array<Record<string, unknown>>;
    coding_standards?: string;
    branching_strategy?: string;
    ai_suggestions?: string;
  };
  deployment?: {
    environments?: Array<Record<string, unknown>>;
    pipeline_steps?: Array<Record<string, unknown>>;
    infrastructure_as_code?: string;
    monitoring?: Record<string, string>;
    ai_suggestions?: string;
  };
  schedule?: {
    milestones?: Array<Record<string, unknown>>;
    sprints?: Array<Record<string, unknown>>;
    estimated_duration_weeks?: number;
    ai_schedule?: string;
  };
  metadata?: Record<string, unknown>;
}

export interface WorkspaceConfiguration {
  provider: string;
  model: string;
  baseUrl: string;
  temperature: number;
  maxTokens: number;
}

export interface WorkspaceSnapshot {
  project: ProjectData | null;
  configuration: WorkspaceConfiguration;
}
