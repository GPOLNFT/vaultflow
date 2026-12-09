// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_04_invalid_recipient
package z_04_invalid_recipient

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func main(cur realm) {
	client := testutils.TestAddress("client")
	arbiter := testutils.TestAddress("arbiter")
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginCaller(client)
	vaultflow.CreateEscrow(cross(cur), "", arbiter, "Audit", "Desc", 7, "M1", "500")
}

// Error:
// vaultflow: invalid recipient address
