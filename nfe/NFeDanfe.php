<?php
/**
 * NFeDanfe — gera o PDF do DANFE a partir do XML da nota (nfephp-org/sped-da).
 *
 * O sped-da quebra se a nota não tiver <enderDest> (endereço do destinatário),
 * o que é permitido em NF-e para consumidor final. Para imprimir, completamos
 * o endereço NA CÓPIA usada para o PDF com "NÃO INFORMADO". O XML guardado
 * (o documento fiscal) nunca é alterado.
 */

use NFePHP\DA\NFe\Danfe;

function nfeCompletarEnderecoParaDanfe(string $xml): string
{
    $dom = new DOMDocument('1.0', 'UTF-8');
    if (!@$dom->loadXML($xml)) {
        throw new InvalidArgumentException('XML da nota inválido.');
    }

    $dest = $dom->getElementsByTagName('dest')->item(0);
    if (!$dest || $dom->getElementsByTagName('enderDest')->length > 0) {
        return $xml;
    }

    $ns = $dest->namespaceURI;
    $ender = $dom->createElementNS($ns, 'enderDest');
    foreach ([
        'xLgr' => 'NAO INFORMADO', 'nro' => 'S/N', 'xBairro' => 'NAO INFORMADO',
        'cMun' => '9999999', 'xMun' => 'NAO INFORMADO', 'UF' => 'EX',
    ] as $tag => $valor) {
        $ender->appendChild($dom->createElementNS($ns, $tag, $valor));
    }

    // Ordem do schema: ... CNPJ/CPF, xNome, enderDest, indIEDest ...
    $xNome = null;
    foreach ($dest->childNodes as $filho) {
        if ($filho->nodeName === 'xNome') {
            $xNome = $filho;
        }
    }
    if ($xNome && $xNome->nextSibling) {
        $dest->insertBefore($ender, $xNome->nextSibling);
    } else {
        $dest->appendChild($ender);
    }

    return $dom->saveXML();
}

function gerarDanfePdf(string $xml): string
{
    if (trim($xml) === '') {
        throw new InvalidArgumentException('XML da nota vazio.');
    }

    $xml = nfeCompletarEnderecoParaDanfe($xml);

    $danfe = new Danfe($xml);
    $danfe->debugMode(false);
    return $danfe->render();
}