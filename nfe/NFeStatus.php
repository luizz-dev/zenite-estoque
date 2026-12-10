<?php
/**
 * Consulta o status do serviço da SEFAZ (cStat 107 = "Serviço em Operação").
 * Arquivo separado para não mexer no NFeEmissor.php.
 * Só é usado no modo real; no modo simulado não existe SEFAZ para consultar.
 */

require_once __DIR__ . '/NFeConfig.php';
require_once __DIR__ . '/NFeXmlBuilder.php';

use NFePHP\Common\Certificate;
use NFePHP\Common\Soap\SoapCurl;
use NFePHP\NFe\Common\Standardize;
use NFePHP\NFe\Tools;

function consultarStatusSefaz(NFeConfig $config, string $cnpj, string $uf): array
{
    $cnpj = nfeSoDigitos($cnpj);
    $uf = strtoupper(trim($uf));
    if (strlen($cnpj) !== 14 || strlen($uf) !== 2) {
        throw new InvalidArgumentException('Informe CNPJ (14 dígitos) e UF para consultar a SEFAZ.');
    }

    $caminho = $config->getCertificatePath();
    if ($caminho === '' || !is_file($caminho)) {
        throw new RuntimeException('Certificado não encontrado: confira NFE_CERTIFICATE_PATH.');
    }
    $certificado = Certificate::readPfx(file_get_contents($caminho), $config->getCertificatePassword());

    $cfg = [
        'atualizacao' => date('Y-m-d H:i:s'),
        'tpAmb' => $config->getAmbientCode(),
        'razaosocial' => 'STATUS',
        'cnpj' => $cnpj,
        'siglaUF' => $uf,
        'schemes' => nfeSchema(),
        'versao' => '4.00',
    ];
    $tools = new Tools(json_encode($cfg), $certificado);
    $tools->model(55);
    $soap = new SoapCurl($certificado);
    $soap->timeout(min(10, max(3, $config->getTimeout())));
    $tools->loadSoapClass($soap);

    try {
        $resposta = $tools->sefazStatus($uf);
    } catch (\Throwable $e) {
        return ['online' => false, 'cStat' => '', 'motivo' => 'Sem resposta da SEFAZ: ' . $e->getMessage()];
    }

    try {
        $std = (new Standardize())->toStd($resposta);
    } catch (\Throwable $e) {
        return ['online' => false, 'cStat' => '', 'motivo' => 'Resposta da SEFAZ ilegível.'];
    }
    $cStat = (string) ($std->cStat ?? '');
    return ['online' => $cStat === '107', 'cStat' => $cStat, 'motivo' => (string) ($std->xMotivo ?? '')];
}