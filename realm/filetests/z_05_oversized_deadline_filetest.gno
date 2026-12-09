// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_05_oversized_deadline
package z_05_oversized_deadline

import (
	"chain"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func main(cur realm) {
	client := testutils.TestAddress("client")
	freelancer := testutils.TestAddress("freelancer")
	arbiter := testutils.TestAddress("arbiter")
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 500}})
	vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Audit", "Desc", 5000, "M1", "500")
}

// Error:
// vaultflow: deadlineDays must be between 0 and 3650
