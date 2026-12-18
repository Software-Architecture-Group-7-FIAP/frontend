variable "name" {
  description = "Prefixo dos recursos."
  type        = string
  default     = "auto-shop-frontend"
}

variable "domains" {
  description = "Endereco do front por ambiente. O CNAME de cada um e criado a mao no Registro.br."
  type        = map(string)
  default = {
    hml  = "app-hml.oficina-workshop.com.br"
    prod = "app.oficina-workshop.com.br"
  }
}

variable "github_sub_prefix" {
  description = "Prefixo do claim sub (formato imutavel) do token OIDC deste repo."
  type        = string
  default     = "repo:Software-Architecture-Group-7-FIAP@279547328/frontend@1487802326"
}
