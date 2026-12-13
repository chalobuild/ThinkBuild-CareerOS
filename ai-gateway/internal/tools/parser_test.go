package tools

import (
	"archive/zip"
	"bytes"
	"strings"
	"testing"
)

func buildTestDOCX(t *testing.T, paragraphs ...string) []byte {
	t.Helper()
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)

	w, err := zw.Create("word/document.xml")
	if err != nil {
		t.Fatalf("create zip entry: %v", err)
	}

	var xmlBody strings.Builder
	xmlBody.WriteString(`<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>`)
	for _, p := range paragraphs {
		xmlBody.WriteString(`<w:p><w:r><w:t>`)
		xmlBody.WriteString(p)
		xmlBody.WriteString(`</w:t></w:r></w:p>`)
	}
	xmlBody.WriteString(`</w:body></w:document>`)

	if _, err := w.Write([]byte(xmlBody.String())); err != nil {
		t.Fatalf("write xml: %v", err)
	}
	if err := zw.Close(); err != nil {
		t.Fatalf("close zip: %v", err)
	}
	return buf.Bytes()
}

func TestExtractText(t *testing.T) {
	t.Run("txt", func(t *testing.T) {
		got, err := ExtractText("resume.txt", strings.NewReader("  Alice\nExperience: Intern  "))
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if got != "Alice\nExperience: Intern" {
			t.Fatalf("got %q", got)
		}
	})

	t.Run("docx", func(t *testing.T) {
		docxBytes := buildTestDOCX(t, "Alice Student", "Built a Go AI gateway")
		got, err := ExtractText("resume.docx", bytes.NewReader(docxBytes))
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if !strings.Contains(got, "Alice Student") || !strings.Contains(got, "Built a Go AI gateway") {
			t.Fatalf("unexpected docx text: %q", got)
		}
	})

	t.Run("unsupported extension", func(t *testing.T) {
		if _, err := ExtractText("resume.png", strings.NewReader("fake")); err == nil {
			t.Fatal("expected error for .png, got nil")
		}
	})
}
