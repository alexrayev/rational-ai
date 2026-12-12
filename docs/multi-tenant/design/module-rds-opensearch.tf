###############################################################################
# Modules: RDS PostgreSQL 17 (Forced RLS + pgvector) & OpenSearch Hybrid RAG
###############################################################################

variable "environment" { type = string }
variable "vpc_id" { type = string }
variable "database_subnet_ids" { type = list(string), default = [] }
variable "private_subnet_ids" { type = list(string), default = [] }
variable "eks_node_security_group" { type = string }

# --- 1. RDS PostgreSQL 17 Multi-AZ Instance ---
resource "aws_db_subnet_group" "postgres" {
  name       = "rational-ai-${var.environment}-db-subnets"
  subnet_ids = var.database_subnet_ids
}

resource "aws_security_group" "postgres" {
  name        = "rational-ai-${var.environment}-pg17-sg"
  description = "Allow PostgreSQL 17 traffic solely from EKS Spring Boot pods"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [var.eks_node_security_group]
  }
}

resource "aws_db_parameter_group" "pg17_rls" {
  name   = "rational-ai-${var.environment}-pg17-rls"
  family = "postgres17"

  parameter {
    name  = "rds.force_ssl"
    value = "1"
  }
  parameter {
    name  = "log_connections"
    value = "1"
  }
  parameter {
    name  = "shared_preload_libraries"
    value = "pg_stat_statements,pgaudit"
  }
}

resource "aws_db_instance" "postgres17" {
  identifier                  = "rational-ai-${var.environment}-pg17"
  engine                      = "postgres"
  engine_version              = "17.2"
  instance_class              = "db.r7g.2xlarge"
  allocated_storage           = 200
  max_allocated_storage       = 2000
  storage_type                = "gp3"
  storage_encrypted           = true
  db_name                     = "rational_ai"
  username                    = "rational_admin"
  manage_master_user_password = true # Rotated automatically via AWS Secrets Manager
  multi_az                    = true
  db_subnet_group_name        = aws_db_subnet_group.postgres.name
  vpc_security_group_ids      = [aws_security_group.postgres.id]
  parameter_group_name        = aws_db_parameter_group.pg17_rls.name
  backup_retention_period     = 14
  deletion_protection         = true
  skip_final_snapshot         = false
  final_snapshot_identifier   = "rational-ai-${var.environment}-pg17-final"
}

# --- 2. OpenSearch Domain (HNSW Dense Vector + BM25 Hybrid Search) ---
resource "aws_security_group" "opensearch" {
  name        = "rational-ai-${var.environment}-opensearch-sg"
  description = "Allow HTTPS 443 to OpenSearch solely from EKS Spring Boot pods"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 443
    to_port         = 443
    protocol        = "tcp"
    security_groups = [var.eks_node_security_group]
  }
}

resource "aws_opensearch_domain" "hybrid_rag" {
  domain_name    = "rational-ai-${var.environment}-rag"
  engine_version = "OpenSearch_2.17"

  cluster_config {
    instance_type            = "r7g.xlarge.search"
    instance_count           = 3
    zone_awareness_enabled   = true
    dedicated_master_enabled = true
    dedicated_master_type    = "m7g.large.search"
    dedicated_master_count   = 3

    zone_awareness_config {
      availability_zone_count = 3
    }
  }

  ebs_options {
    ebs_enabled = true
    volume_type = "gp3"
    volume_size = 300
    iops        = 6000
  }

  vpc_options {
    subnet_ids         = slice(var.private_subnet_ids, 0, min(3, length(var.private_subnet_ids)))
    security_group_ids = [aws_security_group.opensearch.id]
  }

  encrypt_at_rest {
    enabled = true
  }

  node_to_node_encryption {
    enabled = true
  }

  domain_endpoint_options {
    enforce_https       = true
    tls_security_policy = "Policy-Min-TLS-1-2-PFS-2023-10"
  }
}

output "db_instance_endpoint" { value = aws_db_instance.postgres17.endpoint }
output "domain_endpoint" { value = aws_opensearch_domain.hybrid_rag.endpoint }
