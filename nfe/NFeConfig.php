<?php
/**
 * Gerenciador de Configuração de NFe
 *
 * PROPÓSITO: Centralizar toda configuração de NFe em um único lugar
 * para permitir múltiplos ambientes (homologação, produção) sem
 * alterar o código da aplicação.
 *
 * PRINCÍPIO: Separar CONFIGURAÇÃO do CÓDIGO
 *
 * USO:
 *
 *   $config = new NFeConfig();
 *   $ambiente = $config->getEnvironment();  // 'homologacao' ou 'producao'
 *   $url = $config->getServiceUrl();        // URL do web service
 *   $cert = $config->getCertificatePath();  // Caminho do certificado
 *
 */

class NFeConfig
{
    private string $environment;
    private array $settings = [];

    /**
     * Carrega configuração baseado no arquivo .env
     *
     * PRECEDÊNCIA (de quem manda mais para quem manda menos):
     * 1. Variáveis de ambiente do sistema/terminal (ex.: $env:NFE_CERTIFICATE_PATH no PowerShell)
     * 2. Arquivo .env.{ambiente} / .env.local / .env na raiz do projeto
     * 3. Padrão: 'homologacao'
     */
    public function __construct()
    {
        $this->loadEnvironment();
        $this->loadSettings();
    }

    /** Pasta raiz do projeto (a que contém a pasta nfe/ e o arquivo .env). */
    private function projectRoot(): string
    {
        return dirname(__DIR__);
    }

    /**
     * Detecta qual ambiente usar.
     *
     * O arquivo .env é SEMPRE lido (antes só era lido quando NFE_ENVIRONMENT não existia no sistema,
     * e por isso o certificado "sumia" ao trocar de PC ou de terminal).
     */
    private function loadEnvironment(): void
    {
        $envFile = $this->getEnvFilePath();
        if (file_exists($envFile)) {
            $this->loadEnvFile($envFile);
        }

        $env = getenv('NFE_ENVIRONMENT');
        $this->environment = ($env !== false && $env !== '') ? $env : 'homologacao';
    }

    /**
     * Determina qual arquivo .env usar
     *
     * ORDEM DE BUSCA:
     * 1. .env.{environment} (ex: .env.homologacao)
     * 2. .env.local
     * 3. .env
     */
    private function getEnvFilePath(): string
    {
        // Os arquivos .env continuam na raiz do projeto.
        $baseDir = $this->projectRoot();
        $environment = getenv('NFE_ENVIRONMENT') ?: 'homologacao';

        // Tenta arquivo específico do ambiente
        $envSpecific = "{$baseDir}/.env.{$environment}";
        if (file_exists($envSpecific)) {
            return $envSpecific;
        }

        // Tenta .env.local
        $envLocal = "{$baseDir}/.env.local";
        if (file_exists($envLocal)) {
            return $envLocal;
        }

        // Tenta .env
        return "{$baseDir}/.env";
    }

    /**
     * Carrega variáveis do arquivo .env
     *
     * FORMATO ESPERADO:
     *
     *   NFE_ENVIRONMENT=homologacao
     *   NFE_CERTIFICATE_PATH=nfe/storage/certificados-teste/certificado_teste_a1.pfx
     *   NFE_CERTIFICATE_PASSWORD=suaSenha123
     *   NFE_CNPJ=34.028.316/0001-02
     *   NFE_TIMEOUT=30
     *
     * OBS: Linhas com # no início são comentários.
     * Variáveis que já existem no sistema/terminal NÃO são sobrescritas pelo arquivo.
     */
    private function loadEnvFile(string $filePath): void
    {
        if (!file_exists($filePath)) {
            return;
        }

        $lines = file($filePath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false) {
            return;
        }

        foreach ($lines as $line) {
            $line = trim($line);
            // Ignora comentários e linhas sem "="
            if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                continue;
            }

            [$key, $value] = explode('=', $line, 2);
            $key = trim($key);
            if (str_starts_with($key, 'export ')) {
                $key = trim(substr($key, 7));
            }
            $value = trim(trim($value), '\'"');

            // O que já veio do sistema/terminal tem prioridade sobre o arquivo.
            if ($key === '' || getenv($key) !== false) {
                continue;
            }

            putenv("{$key}={$value}");
            $_ENV[$key] = $value;
        }
    }

    /**
     * Carrega todas as configurações de NFe
     */
    private function loadSettings(): void
    {
        if ($this->environment === 'producao') {
            $this->settings = $this->getProductionSettings();
        } else {
            // Padrão: homologação (ambiente seguro para testes)
            $this->settings = $this->getStagingSettings();
        }
    }

    /**
     * Configurações para HOMOLOGAÇÃO (testes)
     *
     * - Conecta aos servidores de TESTE da Receita Federal
     * - Notas com série 900+ são reconhecidas como teste
     * - Aceita certificado de teste
     */
    private function getStagingSettings(): array
    {
        return [
            'environment' => 'homologacao',
            'name' => 'Homologação (Testes)',
            'description' => 'Ambiente de teste - Notas aqui NÃO têm valor fiscal',

            // URLs dos web services da Receita Federal
            'service_urls' => [
                'authorization' => 'https://homolog.nfe.fazenda.gov.br/webservices/NFeAutorizacao4/NFeAutorizacao4.asmx',
                'consultation' => 'https://homolog.nfe.fazenda.gov.br/webservices/NFeConsultaCadastro4/NFeConsultaCadastro4.asmx',
                'status' => 'https://homolog.nfe.fazenda.gov.br/webservices/NFeStatusServico4/NFeStatusServico4.asmx',
                'cancellation' => 'https://homolog.nfe.fazenda.gov.br/webservices/NFeCancelamento4/NFeCancelamento4.asmx',
                'inutilization' => 'https://homolog.nfe.fazenda.gov.br/webservices/NFeInutilizacao4/NFeInutilizacao4.asmx',
            ],

            // CNPJ de teste (sempre igual)
            'test_cnpj' => '34.028.316/0001-02',

            // Série de teste (900-999 são reconhecidas como teste)
            'test_series' => [900, 901, 902, 903, 904, 905],

            // Timeout maior para testes
            'timeout' => 60,

            // Versão da NFe (geralmente 4.0)
            'nfe_version' => '4.00',

            // Ambiente IBGE
            'ambient_code' => 2, // 1 = Produção, 2 = Homologação
        ];
    }

    /**
     * Configurações para PRODUÇÃO (real)
     *
     * ⚠️ ATENÇÃO: TUDO AQUI É REAL — notas emitidas aqui TÊM valor fiscal e
     * exigem certificado A1 com dados reais.
     */
    private function getProductionSettings(): array
    {
        return [
            'environment' => 'producao',
            'name' => 'Produção',
            'description' => 'Ambiente REAL - Notas aqui TÊM valor fiscal',

            // URLs dos web services da Receita Federal
            'service_urls' => [
                'authorization' => 'https://nfe.fazenda.gov.br/webservices/NFeAutorizacao4/NFeAutorizacao4.asmx',
                'consultation' => 'https://nfe.fazenda.gov.br/webservices/NFeConsultaCadastro4/NFeConsultaCadastro4.asmx',
                'status' => 'https://nfe.fazenda.gov.br/webservices/NFeStatusServico4/NFeStatusServico4.asmx',
                'cancellation' => 'https://nfe.fazenda.gov.br/webservices/NFeCancelamento4/NFeCancelamento4.asmx',
                'inutilization' => 'https://nfe.fazenda.gov.br/webservices/NFeInutilizacao4/NFeInutilizacao4.asmx',
            ],

            // Timeout menor em produção (deve ser rápido)
            'timeout' => 30,

            // Versão da NFe
            'nfe_version' => '4.00',

            // Ambiente IBGE
            'ambient_code' => 1, // 1 = Produção
        ];
    }

    /**
     * Retorna o ambiente atual
     *
     * @return string 'homologacao' ou 'producao'
     */
    public function getEnvironment(): string
    {
        return $this->environment;
    }

    /**
     * Retorna toda a configuração
     */
    public function getSettings(): array
    {
        return $this->settings;
    }

    /**
     * Retorna a descrição do ambiente (útil para logs e mensagens ao usuário)
     */
    public function getEnvironmentName(): string
    {
        return $this->settings['name'] ?? 'Desconhecido';
    }

    /**
     * Retorna descrição de aviso do ambiente
     */
    public function getEnvironmentWarning(): string
    {
        return $this->settings['description'] ?? '';
    }

    /**
     * Obter URL de um serviço específico
     *
     * EXEMPLO: $url = $config->getServiceUrl('authorization');
     */
    public function getServiceUrl(string $service = 'authorization'): string
    {
        return $this->settings['service_urls'][$service] ?? '';
    }

    /**
     * Obter caminho do certificado digital
     *
     * O valor de NFE_CERTIFICATE_PATH pode ser:
     *  - RELATIVO à raiz do projeto (recomendado): nfe/storage/certificados-teste/certificado_teste_a1.pfx
     *  - absoluto (C:\...\arquivo.pfx ou /srv/.../arquivo.pfx)
     *
     * Se o caminho informado não existir nesta máquina (ex.: .env copiado de outro PC com
     * "C:\Users\Fulano\..."), tenta achar o MESMO NOME DE ARQUIVO nas pastas padrão do projeto
     * (nfe/storage/certificados-teste e nfe/storage/certificados).
     *
     * Se nada for encontrado, devolve o valor original (para a mensagem de erro mostrar o que foi configurado).
     *
     * @return string Caminho do arquivo .pfx ('' se não configurado)
     */
    public function getCertificatePath(): string
    {
        $configurado = trim((string) (getenv('NFE_CERTIFICATE_PATH') ?: ''));
        if ($configurado === '') {
            return '';
        }

        $root = $this->projectRoot();
        $normalizado = str_replace('\\', '/', $configurado);
        $candidatos = [$configurado];

        $ehAbsoluto = (bool) preg_match('#^([A-Za-z]:/|/)#', $normalizado);
        if (!$ehAbsoluto) {
            $candidatos[] = $root . '/' . ltrim($normalizado, './');
        }

        $nomeArquivo = basename($normalizado);
        foreach (['nfe/storage/certificados-teste', 'nfe/storage/certificados', 'nfe/storage'] as $pasta) {
            $candidatos[] = "{$root}/{$pasta}/{$nomeArquivo}";
        }

        foreach ($candidatos as $candidato) {
            if (is_file($candidato)) {
                return $candidato;
            }
        }
        return $configurado;
    }

    /**
     * Obter senha do certificado
     *
     * ⚠️ SEGURANÇA: nunca coloque a senha em código; use o .env (fora do Git) ou
     * um gerenciador de secrets em produção.
     */
    public function getCertificatePassword(): string
    {
        return getenv('NFE_CERTIFICATE_PASSWORD') ?: '';
    }

    /**
     * Obter CNPJ a usar para emissão
     */
    public function getCnpj(): string
    {
        if ($this->environment === 'homologacao') {
            // Em testes, pode usar CNPJ de teste
            return getenv('NFE_CNPJ') ?: $this->settings['test_cnpj'];
        }

        // Em produção, DEVE ser o CNPJ real
        return getenv('NFE_CNPJ') ?: '';
    }

    /**
     * Obter código de ambiente (IBGE): 1 = Produção, 2 = Homologação
     */
    public function getAmbientCode(): int
    {
        return $this->settings['ambient_code'] ?? 2;
    }

    /**
     * Obter timeout de conexão (segundos)
     */
    public function getTimeout(): int
    {
        return $this->settings['timeout'] ?? 30;
    }

    /**
     * true se homologação
     */
    public function isStaging(): bool
    {
        return $this->environment === 'homologacao';
    }

    /**
     * true se produção
     */
    public function isProduction(): bool
    {
        return $this->environment === 'producao';
    }

    /**
     * Validação de configuração: verifica se os dados necessários foram preenchidos
     *
     * @return array ['valid' => bool, 'errors' => array]
     */
    public function validate(): array
    {
        $errors = [];

        // Verificar certificado
        $certPath = $this->getCertificatePath();
        if (empty($certPath)) {
            $errors[] = 'NFE_CERTIFICATE_PATH não configurado';
        } elseif (!file_exists($certPath)) {
            $errors[] = "Arquivo de certificado não encontrado: {$certPath}";
        }

        // Verificar senha do certificado
        if (empty($this->getCertificatePassword())) {
            $errors[] = 'NFE_CERTIFICATE_PASSWORD não configurado';
        }

        // Verificar CNPJ
        if (empty($this->getCnpj())) {
            $errors[] = 'NFE_CNPJ não configurado';
        }

        // Verificar variáveis de ambiente
        if (empty($this->environment)) {
            $errors[] = 'NFE_ENVIRONMENT não detectado';
        }

        return [
            'valid' => empty($errors),
            'errors' => $errors,
            'warnings' => $this->isProduction() ? ['Você está em PRODUÇÃO!'] : []
        ];
    }

    /**
     * Exibir configuração atual (para debug). Não exibe a senha do certificado.
     */
    public function toArray(): array
    {
        return [
            'environment' => $this->environment,
            'name' => $this->getEnvironmentName(),
            'description' => $this->getEnvironmentWarning(),
            'certificate_path' => $this->getCertificatePath(),
            'cnpj' => $this->getCnpj(),
            'ambient_code' => $this->getAmbientCode(),
            'timeout' => $this->getTimeout(),
            'service_urls' => $this->settings['service_urls'] ?? [],
            // Propositalmente não inclui: certificate_password
        ];
    }
}